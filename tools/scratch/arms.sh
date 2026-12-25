#!/bin/bash
# arms.sh <rounds> "<try list or empty>" weapon...   each weapon against the sword, three at a time, both ways round
cd /home/user/volleyball-game
R=$1; T=$2; shift 2
one() { # weapon
  local t=(); [ -n "$T" ] && t=(--try "$T")
  local a=$(timeout 100 node tools/tourney.mjs --levels 3,3 --weapons $1,sword --rounds $((R/2)) --seed 11 "${t[@]}" 2>&1)
  local b=$(timeout 100 node tools/tourney.mjs --levels 3,3 --weapons sword,$1 --rounds $((R/2)) --seed 23 "${t[@]}" 2>&1)
  python3 - "$1" "$a" "$b" <<'PY'
import sys,re
w,a,b=sys.argv[1:]
def f(t):
    m=re.search(r'wins (\d+),(\d+)',t); d=re.search(r'median ([\d.]+)',t); e=re.search(r'ends (.*)',t); fb=re.search(r'first blood wins\s+(\d+)',t)
    return (int(m[1]),int(m[2]),float(d[1]),e[1],int(fb[1])) if m else (0,0,0,t[-200:],0)
x,y=f(a),f(b)
won=x[0]+y[1]; n=sum(x[:2])+sum(y[:2])
print(f"{w:9} {100*won/max(n,1):4.0f}% of {n}  median {(x[2]+y[2])/2:.1f}  first blood {(x[4]+y[4])/2:.0f}%  {x[3][:150]}")
PY
}
export -f one; export R T
printf '%s\n' "$@" | xargs -P 3 -I{} bash -c 'one {}'
