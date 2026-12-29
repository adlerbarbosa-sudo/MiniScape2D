# 1
case $1 in
tela) SHOTS=lab/out/s VIDEO=1 timeout 1100 node tests/rei.js tela; r=$?; node lab/print.js lab/out/s/*.jpg $(ls -S lab/out/s/*.webm | head -3); exit $r;;
antes) git worktree add -q /tmp/antes origin/main; ln -s $PWD/node_modules /tmp/antes/node_modules; node lab/antes.js /tmp/antes; node lab/print.js lab/out/a/*.jpg;;
outros) node tests/rei.js motor; node tests/rei.js servidor; node tests/royal.js; node tests/missoes.js; node tests/vivo.js motor contrato servidor;;
esac
