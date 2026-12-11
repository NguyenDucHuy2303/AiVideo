#!/bin/bash
# scene:time pairs → st_<scene>_<time>.png, then a contact sheet
cd /tmp/claude-1001/s/343358624688/scratchpad/dua4
rm -f st_*.png
for p in "$@"; do i=${p%%:*}; t=${p##*:}; node still.ts $i $t st_${i}_$t.png 2>&1 | grep -v "^$" | tail -2; done
ls st_*.png | sort -V > /dev/null
ffmpeg -v error -y $(for p in "$@"; do i=${p%%:*}; t=${p##*:}; echo -n "-i st_${i}_$t.png "; done) -filter_complex "$(n=$#; for k in $(seq 0 $((n-1))); do echo -n "[$k:v]scale=270:480,drawtext=text='$k':x=8:y=8:fontsize=28:fontcolor=red[v$k];"; done; for k in $(seq 0 $((n-1))); do echo -n "[v$k]"; done; echo -n "xstack=inputs=$#:layout=$(python3 -c "
n=$#;c=6
print('|'.join(f'{(k%c)*270}_{(k//c)*480}' for k in range(n)))")")" sheet.png
