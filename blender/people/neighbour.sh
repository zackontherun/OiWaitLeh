#!/bin/sh
# neighbour.sh <name> <pattern> : one new neighbour from variants.py, start to finish. Needs MH (MakeHuman data) and PY (a python with bpy, scipy, pillow)
set -e; cd "$(dirname "$0")"; export PEOPLE_AS=$1 PEOPLE_WORK=${WORK:-/tmp/people}/$1; mkdir -p "$PEOPLE_WORK"
[ -n "$REPAINT" ] || ${PY:-python3} drape.py "$2" 2
${PY:-python3} heads.py "$2"; ${PY:-python3} person.py "$2" 1024
