export type MineCell={mine:boolean;revealed:boolean;flagged:boolean;adjacent:number};
function neighbors(index:number,width:number,height:number){const x=index%width,y=Math.floor(index/width),out:number[]=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if((dx||dy)&&nx>=0&&ny>=0&&nx<width&&ny<height)out.push(ny*width+nx);}return out;}
export function createMinefield(width:number,height:number,mineCount:number,safeIndex:number,random=Math.random):MineCell[]{
  const cells:MineCell[]=Array.from({length:width*height},()=>({mine:false,revealed:false,flagged:false,adjacent:0}));const forbidden=new Set([safeIndex,...neighbors(safeIndex,width,height)]);const choices=cells.map((_,i)=>i).filter(i=>!forbidden.has(i));
  for(let n=0;n<Math.min(mineCount,choices.length);n++){const pick=Math.floor(random()*choices.length);cells[choices.splice(pick,1)[0]].mine=true;}
  cells.forEach((cell,i)=>cell.adjacent=neighbors(i,width,height).filter(n=>cells[n].mine).length);return cells;
}
export function revealCells(cells:MineCell[],width:number,height:number,start:number){const queue=[start],seen=new Set<number>();while(queue.length){const index=queue.shift()!;if(seen.has(index)||cells[index].flagged||cells[index].mine)continue;seen.add(index);cells[index].revealed=true;if(cells[index].adjacent===0)queue.push(...neighbors(index,width,height));}}
