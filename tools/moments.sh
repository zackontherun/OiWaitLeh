#!/bin/bash
# the pictures that matter, four at a time: tools/moments.sh outDir [w h dpr]
O=$1; W=${2:-390}; H=${3:-844}; D=${4:-1.5}; mkdir -p $O; cd "$(dirname "$0")/.."
s() { timeout 110 node tools/still.mjs $O/$1.png "seed=1&ride=${5:-1}" "$2" "$3" $W $H $D > $O/$1.txt 2>&1; }
s 01-first good "vm.stop===0 && vm.people[0] && vm.people[0].d<1.6" & s 02-rajan good "vm.stop===1 && vm.people.some(p=>p.who==='rajan'&&p.phase==='approach'&&p.d<1.2)" & s 03-two all "vm.stop===2 && vm.people.some(p=>p.id==='goh~'&&p.d<1.5)" & s 04-return skip:0 "vm.stop===2 && vm.people.some(p=>p.id==='goh'&&p.phase==='approach'&&p.d<4.2)" & wait
s 05-shut good "vm.stop===2 && vm.door.state==='closing' && vm.door.open<0.42" & s 06-sim good "vm.stop===3 && vm.people.some(p=>p.who==='sim'&&p.phase==='approach'&&p.d<1.3)" & s 07-gap good "vm.stop===4 && vm.people.some(p=>p.who==='nurul'&&p.phase==='approach'&&p.d<0.9)" & s 08-signal good "vm.stop===5 && vm.people.some(p=>p.gesture==='signal'&&p.gT>0.9)" & wait
s 09-loss all "vm.phase==='loss' && vm.loss.t>4.2" & s 10-four good "vm.phase==='travel' && vm.stop===5 && vm.travel>0.5 || vm.phase==='travel' && vm.people.length>=4 && vm.travel>0.5" & s 11-home good "vm.phase==='level1' && vm.end.t>3.4" & s 12-hold good "vm.phase==='level1' && vm.people.some(p=>p.gesture==='hold_door'&&p.gT>1.2)" & wait
cat $O/*.txt | grep -v '^\s*$' | grep png -A3 | tr -d '\n' | sed 's/\/[^ ]*png/\n&/g' | cut -c1-200
