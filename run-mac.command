#!/bin/sh
# Double-click to start My-Brand-TV. Keep this window open while you use it.
cd "$(dirname "$0")"
(sleep 1; open http://localhost:4940) &
python3 server.py
