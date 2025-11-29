#!/usr/bin/env bash

../maelstrom/maelstrom test -w lin-kv --bin ./distributed/start.js --node-count 10 --time-limit 30 --concurrency 4n --rate 100 --nemesis-interval 1 --nemesis partition
