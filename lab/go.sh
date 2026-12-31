# 2
case $1 in
previa) git worktree add -q /tmp/base origin/main; ln -s $PWD/node_modules /tmp/base/node_modules; node lab/previa.js; r=$?; node lab/print.js lab/out/p/*.png; exit $r;;
*) node tests/$1.js $2;;
esac
