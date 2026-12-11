package com.mybrandtv.launcher;

import android.content.Context;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The phone remote, served by the TV itself (no computer needed). It speaks the same small API as server.py,
 * so the same remote page works with both:
 *   GET  /remote/, /tv/..., /vendor/...   the remote page and the files it shares with the TV page
 *   GET  /api/state, /api/wait            current settings, and a long-poll that answers when something changes
 *   POST /api/remote                      a key press or shortcut, sent straight to the TV page
 *   POST /api/prefs, /api/wallpaper       changes, handed to the TV page, which checks and stores them
 *   POST /api/photo, GET /photos/...      photos sent from the phone; the files are kept here, the list by the page
 * The TV page owns the settings (as in server mode the server does): this class never interprets them, it only
 * relays requests to the page and answers with what the page reports.
 */
final class RemoteServer {
    interface Page {
        /** Runs JavaScript in the TV page (on the UI thread). */
        void runJs(String js);
        /** Brings the home screen back in front of whatever app is open. */
        void toFront();
    }

    static final int FIRST_PORT = 4940;
    private static final int MAX_BODY = 512 * 1024;
    private static final int MAX_PHOTO_BODY = 6 * 1024 * 1024;
    private static final int MAX_PHOTO_BYTES = 4 * 1024 * 1024;
    private static final int MAX_THUMB_BYTES = 300 * 1024;
    private static final int MAX_PHOTOS = 40;
    private static final Pattern PHOTO_ID = Pattern.compile("^[0-9a-f]{16}$");
    private static final Pattern PHOTO_PATH = Pattern.compile("^/?(?:www/)?photos/([0-9a-f]{16})(-t)?\\.jpg$");
    static final Map<String, String> MIME = new HashMap<>();
    static {
        String[][] m = {{"html", "text/html"}, {"js", "text/javascript"}, {"css", "text/css"}, {"svg", "image/svg+xml"},
                {"jpg", "image/jpeg"}, {"png", "image/png"}, {"ttf", "font/ttf"}, {"json", "application/json"}, {"txt", "text/plain"}};
        for (String[] e : m) MIME.put(e[0], e[1]);
    }

    private final Context ctx;
    private final Page page;
    private final File photos;
    private final SecureRandom random = new SecureRandom();
    private final Object lock = new Object();
    private final Map<Integer, String[]> replies = new HashMap<>();
    private ServerSocket socket;
    private ThreadPoolExecutor pool;
    private volatile int port = -1;
    // published by the page; guarded by lock
    private JSONObject prefs = new JSONObject();
    private JSONArray tvApps = new JSONArray();
    private int event = 0, remoteN = 0, nextReply = 1;
    private String remoteCmd = null;

    RemoteServer(Context ctx, Page page) {
        this.ctx = ctx.getApplicationContext();
        this.page = page;
        this.photos = new File(ctx.getFilesDir(), "photos");
    }

    // ------------------------------------------------------------------ lifecycle

    void start() {
        for (int p = FIRST_PORT; p < FIRST_PORT + 10 && socket == null; p++) {
            try {
                ServerSocket s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(p));
                socket = s;
                port = p;
            } catch (IOException ignored) {
            }
        }
        if (socket == null) return;
        // a few requests at a time: one long-poll per phone plus taps. More than that is refused, not queued forever.
        pool = new ThreadPoolExecutor(4, 12, 30, TimeUnit.SECONDS, new ArrayBlockingQueue<Runnable>(16));
        Thread t = new Thread(new Runnable() {
            public void run() { acceptLoop(); }
        }, "mbtv-remote");
        t.setDaemon(true);
        t.start();
    }

    void stop() {
        try { if (socket != null) socket.close(); } catch (IOException ignored) { }
        if (pool != null) pool.shutdownNow();
        synchronized (lock) { lock.notifyAll(); }
    }

    /** http://<this TV's Wi-Fi address>:<port>/remote/, or "" when the TV has no network address. */
    String url() {
        String ip = lanIp();
        return port < 0 || ip == null ? "" : "http://" + ip + ":" + port + "/remote/";
    }

    private void acceptLoop() {
        while (!socket.isClosed()) {
            final Socket c;
            try {
                c = socket.accept();
            } catch (IOException e) {
                return;
            }
            try {
                pool.execute(new Runnable() {
                    public void run() { serve(c); }
                });
            } catch (Exception busy) {
                closeQuietly(c);
            }
        }
    }

    // ------------------------------------------------------------------ what the page tells us

    /** The page's current settings and home-screen apps: {prefs, tv_apps}. Wakes every waiting phone. */
    void publish(String json) {
        try {
            JSONObject o = new JSONObject(json);
            synchronized (lock) {
                if (o.has("prefs")) prefs = o.getJSONObject("prefs");
                if (o.has("tv_apps")) tvApps = o.getJSONArray("tv_apps");
                event++;
                lock.notifyAll();
            }
        } catch (Exception ignored) {
        }
    }

    /** The page's answer to a relayed request. */
    void reply(int id, String json) {
        synchronized (lock) {
            String[] box = replies.get(id);
            if (box != null) {
                box[0] = json == null ? "{}" : json;
                lock.notifyAll();
            }
        }
    }

    /** Hands a request to the page and waits (briefly) for its answer. Null if the page didn't answer. */
    private JSONObject relay(String kind, JSONObject body) {
        int id;
        String[] box = new String[1];
        synchronized (lock) {
            id = nextReply++;
            replies.put(id, box);
        }
        page.runJs("window.mbtvApi && window.mbtvApi(" + id + "," + JSONObject.quote(kind) + "," + JSONObject.quote(body.toString()) + ")");
        long until = System.currentTimeMillis() + 5000;
        synchronized (lock) {
            try {
                while (box[0] == null && System.currentTimeMillis() < until) lock.wait(Math.max(1, until - System.currentTimeMillis()));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            replies.remove(id);
        }
        try {
            return box[0] == null ? null : new JSONObject(box[0]);
        } catch (Exception e) {
            return null;
        }
    }

    // ------------------------------------------------------------------ HTTP

    private static final class Req {
        String method, path, query = "";
        Map<String, String> headers = new HashMap<>();
        byte[] body = new byte[0];
    }

    private void serve(Socket c) {
        try {
            c.setSoTimeout(30000);
            InputStream in = new BufferedInputStream(c.getInputStream());
            OutputStream out = c.getOutputStream();
            Req r = read(in);
            if (r == null) { send(out, 400, "text/plain", "Bad request".getBytes("UTF-8")); return; }
            route(r, out);
        } catch (Exception ignored) {
        } finally {
            closeQuietly(c);
        }
    }

    private Req read(InputStream in) throws IOException {
        String line = readLine(in);
        if (line == null) return null;
        String[] parts = line.split(" ");
        if (parts.length < 2) return null;
        Req r = new Req();
        r.method = parts[0];
        String target = parts[1];
        int q = target.indexOf('?');
        r.path = q < 0 ? target : target.substring(0, q);
        if (q >= 0) r.query = target.substring(q + 1);
        int total = 0;
        for (String h; (h = readLine(in)) != null && !h.isEmpty(); ) {
            if ((total += h.length()) > 16 * 1024) return null;
            int colon = h.indexOf(':');
            if (colon > 0) r.headers.put(h.substring(0, colon).trim().toLowerCase(Locale.ROOT), h.substring(colon + 1).trim());
        }
        if ("POST".equals(r.method)) {
            int n;
            try {
                n = Integer.parseInt(r.headers.containsKey("content-length") ? r.headers.get("content-length") : "0");
            } catch (NumberFormatException e) {
                return null;
            }
            int limit = "/api/photo".equals(r.path) ? MAX_PHOTO_BODY : MAX_BODY;
            if (n < 0 || n > limit) { r.body = null; return r; }
            byte[] b = new byte[n];
            int got = 0;
            while (got < n) {
                int k = in.read(b, got, n - got);
                if (k < 0) return null;
                got += k;
            }
            r.body = b;
        }
        return r;
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        for (int ch; (ch = in.read()) != -1; ) {
            if (ch == '\n') break;
            if (ch != '\r') b.write(ch);
            if (b.size() > 8192) return null;
        }
        return b.size() == 0 && in.available() < 0 ? null : b.toString("UTF-8");
    }

    private void route(Req r, OutputStream out) throws Exception {
        String p = r.path;
        if ("GET".equals(r.method)) {
            if (p.equals("/") || p.equals("/remote")) { redirect(out, "/remote/"); return; }
            if (p.equals("/api/state")) { json(out, state()); return; }
            if (p.equals("/api/wait")) { json(out, waitFor(param(r.query, "e"), param(r.query, "r"))); return; }
            Matcher m = PHOTO_PATH.matcher(p);
            if (m.matches()) { file(out, photoFile(m.group(1), m.group(2) != null)); return; }
            if (p.startsWith("/remote/") || p.startsWith("/tv/") || p.startsWith("/vendor/")) { asset(out, p); return; }
            send(out, 404, "text/plain", "Not found".getBytes("UTF-8"));
            return;
        }
        if (!"POST".equals(r.method)) { send(out, 405, "text/plain", new byte[0]); return; }
        if (r.body == null) { json(out, 413, err("Too big.")); return; }
        JSONObject d;
        try {
            d = new JSONObject(new String(r.body, "UTF-8"));
        } catch (Exception e) {
            d = new JSONObject();
        }
        if (p.equals("/api/remote")) {
            String cmd = d.optString("cmd", "");
            if (cmd.length() > 80) cmd = cmd.substring(0, 80);
            synchronized (lock) {
                remoteCmd = cmd;
                remoteN++;
                lock.notifyAll();
            }
            // these show something on the home screen, so they must also leave an app the phone or the TV opened
            if (cmd.equals("home") || cmd.equals("saver") || cmd.startsWith("open:") || cmd.startsWith("view:")) page.toFront();
            page.runJs("window.mbtvCommand && window.mbtvCommand(" + JSONObject.quote(cmd) + ")");
            json(out, new JSONObject().put("ok", true));
            return;
        }
        if (p.equals("/api/prefs") || p.equals("/api/wallpaper")) {
            JSONObject a = relay(p.equals("/api/prefs") ? "prefs" : "wallpaper", d);
            json(out, a != null ? a : err("The TV didn't answer. Try again."));
            return;
        }
        if (p.equals("/api/photo")) { json(out, photo(d)); return; }
        json(out, 404, err("Not found."));
    }

    private JSONObject state() throws Exception {
        synchronized (lock) {
            return new JSONObject().put("prefs", prefs).put("tv_apps", tvApps).put("event", event)
                    .put("remote", new JSONObject().put("cmd", remoteCmd == null ? JSONObject.NULL : remoteCmd).put("n", remoteN))
                    .put("remote_url", url());
        }
    }

    private JSONObject waitFor(String e, String rn) throws Exception {
        int ev, r;
        try { ev = Integer.parseInt(e); r = Integer.parseInt(rn); } catch (Exception x) { ev = -1; r = -1; }
        long until = System.currentTimeMillis() + 20000;
        synchronized (lock) {
            while (event == ev && remoteN == r && System.currentTimeMillis() < until && !socket.isClosed()) {
                lock.wait(Math.max(1, until - System.currentTimeMillis()));
            }
            return new JSONObject().put("event", event)
                    .put("remote", new JSONObject().put("cmd", remoteCmd == null ? JSONObject.NULL : remoteCmd).put("n", remoteN));
        }
    }

    // ------------------------------------------------------------------ photos

    File photoFile(String id, boolean thumb) {
        return new File(photos, id + (thumb ? "-t" : "") + ".jpg");
    }

    private JSONObject photo(JSONObject d) throws Exception {
        String action = d.optString("action");
        if ("add".equals(action)) {
            synchronized (lock) {
                JSONArray list = prefs.optJSONArray("photos");
                if (list != null && list.length() >= MAX_PHOTOS)
                    return err("You have " + MAX_PHOTOS + " photos already. Delete one on the phone first.");
            }
            byte[] full = jpeg(d.optString("full"), MAX_PHOTO_BYTES), thumb = jpeg(d.optString("thumb"), MAX_THUMB_BYTES);
            if (full == null || thumb == null) return err("That picture couldn't be read. Try another one.");
            byte[] raw = new byte[8];
            random.nextBytes(raw);
            StringBuilder id = new StringBuilder();
            for (byte b : raw) id.append(String.format(Locale.ROOT, "%02x", b & 0xff));
            if (!photos.isDirectory() && !photos.mkdirs()) return err("The TV couldn't save the photo.");
            write(photoFile(id.toString(), false), full);
            write(photoFile(id.toString(), true), thumb);
            JSONObject a = relay("photo-add", new JSONObject().put("id", id.toString())
                    .put("name", d.optString("name", "")).put("use", d.optBoolean("use")));
            if (a == null || !a.optBoolean("ok")) {      // the page didn't take it: don't leave orphan files
                photoFile(id.toString(), false).delete();
                photoFile(id.toString(), true).delete();
                return a != null ? a : err("The TV didn't answer. Try again.");
            }
            return a;
        }
        if ("delete".equals(action) && PHOTO_ID.matcher(d.optString("id")).matches()) {
            String id = d.optString("id");
            JSONObject a = relay("photo-delete", new JSONObject().put("id", id));
            if (a != null && a.optBoolean("ok")) {
                photoFile(id, false).delete();
                photoFile(id, true).delete();
            }
            return a != null ? a : err("The TV didn't answer. Try again.");
        }
        return err("Bad request.");
    }

    private static byte[] jpeg(String b64, int limit) {
        if (b64 == null || b64.isEmpty() || b64.length() > limit / 3 * 4 + 8) return null;
        byte[] raw;
        try {
            raw = Base64.decode(b64, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            return null;
        }
        boolean ok = raw.length > 3 && raw.length <= limit && (raw[0] & 0xff) == 0xff && (raw[1] & 0xff) == 0xd8 && (raw[2] & 0xff) == 0xff;
        return ok ? raw : null;
    }

    private static void write(File f, byte[] data) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        FileOutputStream o = new FileOutputStream(tmp);
        try { o.write(data); } finally { o.close(); }
        if (!tmp.renameTo(f)) throw new IOException("rename");
    }

    // ------------------------------------------------------------------ responses

    private static JSONObject err(String msg) throws Exception {
        return new JSONObject().put("ok", false).put("error", msg);
    }

    private static String param(String query, String key) {
        for (String kv : query.split("&")) {
            int eq = kv.indexOf('=');
            if (eq > 0 && kv.substring(0, eq).equals(key)) {
                try { return URLDecoder.decode(kv.substring(eq + 1), "UTF-8"); } catch (Exception e) { return ""; }
            }
        }
        return "";
    }

    private void asset(OutputStream out, String path) throws IOException {
        if (path.endsWith("/")) path += "index.html";
        String rel = "www" + path;
        int dot = rel.lastIndexOf('.');
        String mime = dot < 0 ? null : MIME.get(rel.substring(dot + 1).toLowerCase(Locale.ROOT));
        if (rel.contains("..") || mime == null) { send(out, 404, "text/plain", new byte[0]); return; }
        InputStream in;
        try {
            in = ctx.getAssets().open(rel);
        } catch (IOException e) {
            send(out, 404, "text/plain", "Not found".getBytes("UTF-8"));
            return;
        }
        stream(out, mime, in, path.endsWith(".html") || path.endsWith(".js") || path.endsWith(".css"));
    }

    private void file(OutputStream out, File f) throws IOException {
        if (!f.isFile()) { send(out, 404, "text/plain", new byte[0]); return; }
        stream(out, "image/jpeg", new FileInputStream(f), false);
    }

    private static void stream(OutputStream out, String mime, InputStream in, boolean noCache) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        try {
            byte[] buf = new byte[1 << 16];
            for (int k; (k = in.read(buf)) > 0; ) b.write(buf, 0, k);
        } finally {
            in.close();
        }
        head(out, 200, mime, b.size(), noCache ? "no-cache" : "max-age=86400");
        b.writeTo(out);
        out.flush();
    }

    private static void json(OutputStream out, JSONObject o) throws IOException { json(out, 200, o); }

    private static void json(OutputStream out, int code, JSONObject o) throws IOException {
        byte[] b = o.toString().getBytes("UTF-8");
        head(out, code, "application/json", b.length, "no-store");
        out.write(b);
        out.flush();
    }

    private static void send(OutputStream out, int code, String mime, byte[] b) throws IOException {
        head(out, code, mime, b.length, "no-store");
        out.write(b);
        out.flush();
    }

    private static void redirect(OutputStream out, String to) throws IOException {
        out.write(("HTTP/1.1 302 Found\r\nLocation: " + to + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
        out.flush();
    }

    private static void head(OutputStream out, int code, String mime, int len, String cache) throws IOException {
        String reason = code == 200 ? "OK" : code == 404 ? "Not Found" : code == 413 ? "Payload Too Large" : "Error";
        String type = mime.startsWith("text/") || mime.equals("application/json") || mime.equals("image/svg+xml") ? mime + "; charset=utf-8" : mime;
        out.write(("HTTP/1.1 " + code + " " + reason + "\r\nContent-Type: " + type + "\r\nContent-Length: " + len +
                "\r\nCache-Control: " + cache + "\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
    }

    private static void closeQuietly(Socket s) {
        try { s.close(); } catch (IOException ignored) { }
    }

    /** The TV's address on the home network (Wi-Fi or Ethernet). */
    static String lanIp() {
        try {
            String fallback = null;
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback() || ni.isVirtual()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String name = ni.getName();
                    if (name.startsWith("wlan") || name.startsWith("eth")) return a.getHostAddress();
                    if (fallback == null) fallback = a.getHostAddress();
                }
            }
            return fallback;
        } catch (Exception e) {
            return null;
        }
    }
}
