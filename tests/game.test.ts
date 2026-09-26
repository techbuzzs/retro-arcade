import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bestMove,result,lines,type Board} from '../src/game.ts';
test('recognizes every winning line',()=>{for(const line of lines){const board:Board=Array(9).fill(null);line.forEach(i=>board[i]='X');assert.equal(result(board).winner,'X');}});
test('recognizes draws and unfinished games',()=>{assert.equal(result(['X','O','X','X','O','O','O','X','X']).winner,'draw');assert.equal(result(Array(9).fill(null)).winner,null);});
test('computer never loses against any sequence of human moves',()=>{function visit(board:Board){const outcome=result(board).winner;assert.notEqual(outcome,'X');if(outcome)return;for(let i=0;i<9;i++)if(!board[i]){const next=[...board];next[i]='X';assert.notEqual(result(next).winner,'X');if(!result(next).winner){const before=[...next];const move=bestMove(next);assert.deepEqual(next,before);assert.equal(next[move],null);next[move]='O';visit(next);}}}visit(Array(9).fill(null));});
