# look.sh out.png "url part" width height
# Always with the people the game is going to use: the old look on the new skeleton. Until all of them are in client/assets/people,
# they come from the helper's own folder.
W=/tmp/claude-0/s/151705309153/scratchpad/street/body/www
cd $W && timeout 70 node /tmp/claude-0/s/151705309153/scratchpad/photo/snap.mjs "tools/figure.html?$2" "$1" $3 $4 1 60 2>&1 | tail -3
