# 3: na base (main) e aqui, para comparar
if [ "$1" = base ]; then shift; git worktree add -q /tmp/base origin/main; ln -s $PWD/node_modules /tmp/base/node_modules; cd /tmp/base; fi
timeout 900 node tests/$1.js $2
