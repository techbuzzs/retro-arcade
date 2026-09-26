export type Mark = 'X' | 'O';
export type Board = (Mark | null)[];
export const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
export function result(board: Board): { winner: Mark | 'draw' | null; line: number[] } {
  for (const line of lines) if (board[line[0]] && line.every(i => board[i] === board[line[0]])) return {winner: board[line[0]], line};
  return {winner: board.every(Boolean) ? 'draw' : null, line: []};
}
export function bestMove(board: Board): number {
  function score(turn: Mark, depth: number): number {
    const {winner} = result(board);
    if (winner) return winner === 'O' ? 10-depth : winner === 'X' ? depth-10 : 0;
    const values: number[] = [];
    for (let i=0;i<9;i++) if (!board[i]) { board[i]=turn; values.push(score(turn === 'O' ? 'X' : 'O',depth+1)); board[i]=null; }
    return turn === 'O' ? Math.max(...values) : Math.min(...values);
  }
  let move=-1, highest=-Infinity;
  if (result(board).winner) return move;
  for (const i of [4,0,2,6,8,1,3,5,7]) if (!board[i]) { board[i]='O'; const value=score('X',0); board[i]=null; if(value>highest){highest=value;move=i;} }
  return move;
}
