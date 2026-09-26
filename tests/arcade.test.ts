import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moveSnake} from '../src/snake.ts';
import {createMinefield,revealCells} from '../src/minesweeper.ts';
test('snake moves and detects walls',()=>{assert.deepEqual(moveSnake([{x:1,y:1},{x:0,y:1}],'right',4)?.[0],{x:2,y:1});assert.equal(moveSnake([{x:0,y:0}],'left',4),null);});
test('minefield keeps the first tile and its neighbors safe',()=>{const cells=createMinefield(9,9,10,40,()=>0);assert.equal(cells.filter(x=>x.mine).length,10);assert.equal(cells[40].mine,false);assert.equal(cells[40].adjacent,0);});
test('revealing an empty area never reveals a mine',()=>{const cells=createMinefield(9,9,10,40,()=>0);revealCells(cells,9,9,40);assert.equal(cells.some(x=>x.mine&&x.revealed),false);assert.equal(cells[40].revealed,true);});
