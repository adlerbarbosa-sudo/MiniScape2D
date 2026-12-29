# 4
case $1 in
lia|toro) Q=Lia; [ $1 = toro ] && Q=Toro; QUEM=$Q SHOTS=lab/out/s VIDEO=1 timeout 700 node tests/rei.js tela; r=$?; node lab/print.js lab/out/s/*.jpg $(ls -S lab/out/s/*.webm | head -1); exit $r;;
base) git worktree add -q /tmp/base origin/claude/project-thread-1f1h2o; ln -s $PWD/node_modules /tmp/base/node_modules; cd /tmp/base; node tests/missoes.js;;
outros) node tests/missoes.js;;
esac
