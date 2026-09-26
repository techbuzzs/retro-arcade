export type Direction='up'|'down'|'left'|'right';
export type Point={x:number;y:number};
export function moveSnake(snake:Point[],direction:Direction,size:number):Point[]|null{
  const delta:Record<Direction,Point>={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
  const head={x:snake[0].x+delta[direction].x,y:snake[0].y+delta[direction].y};
  if(head.x<0||head.y<0||head.x>=size||head.y>=size||snake.slice(0,-1).some(p=>p.x===head.x&&p.y===head.y))return null;
  return [head,...snake];
}
