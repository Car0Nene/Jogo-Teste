#!/bin/bash
cd /home/claude/trailer2
for s in n_throw h_a4 h_a1 h_a2 h_a3 h_b1 h_i1 h_i4 h_i2; do
  node capture.mjs scenes/$s.json > log-$s.txt 2>&1
  echo "$s $(tail -1 log-$s.txt)" >> progress.txt
done
echo ALLDONE >> progress.txt
