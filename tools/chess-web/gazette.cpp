// Original daily compositions. Play deterministic, legal training games with
// Marvelous' own move generator. Keep only a uniquely winning first move and
// test every defense to a two-move problem. No external game database.
#include "movegen.h"
#include <array>
#include <cstdio>
#include <string>
#include <vector>

namespace {
u64 seed = 0xfab016aa2d3ULL;
unsigned below(unsigned count) {
  seed ^= seed << 13;
  seed ^= seed >> 7;
  seed ^= seed << 17;
  return seed % count;
}

Move mates(Position& pos, bool unique) {
  MoveList legal;
  generate_legal(pos, legal);
  Move win;
  for(int i=0;i<legal.size();++i) {
    Move m=legal[i];
    if (!pos.gives_check(m)) continue;
    pos.make(m);
    MoveList replies;
    generate_legal(pos,replies);
    bool mate = pos.in_check() && !replies.size();
    pos.unmake(m);
    if(!mate) continue;
    if (!unique) return m;
    if(win) return Move::none();
    win=m;
  }
  return win;
}

struct Line {
  Move key, defense, finish;
};

Line force(Position& pos, Move m) {
  pos.make(m);
  MoveList replies;
  generate_legal(pos,replies);
  Line line;
  for(int i=0;i<replies.size();++i){
    const Move reply=replies[i];
    pos.make(reply);
    const Move mate=mates(pos,false);
    pos.unmake(reply);
    if(!mate) {
      line=Line{};
      break;
    }
    // Prefer a reply that visibly fights back.
    if (!line.key || pos.is_capture(reply)) line = {m,reply,mate};
  }
  pos.unmake(m);
  return line;
}

Line doublet(Position& pos, const MoveList& moves) {
  if(mates(pos,false)) return {};
  Line found;
  for(int i=0; i<moves.size(); ++i) {
    Move m = moves[i];
    if(!pos.gives_check(m)) continue;
    auto line=force(pos,m);
    if(!line.key) continue;
    if(found.key) return {};
    found=line;
  }
  if(!found.key) return {};
  for(int i=0; i<moves.size(); ++i)
    if(!pos.gives_check(moves[i]) && force(pos,moves[i]).key) return {};
  return found;
}

std::string build(int day) {
  bool harder = day%3==1;
  for(int game=0;game<2000;++game){
    Position pos;
    for(int ply=0;ply<72;++ply) {
      MoveList legal;
      generate_legal(pos,legal);
      if(!legal.size() || pos.is_draw(0)) break;
      if (ply>7 && (ply&1)==(day&1)) {
        Line line=harder ? doublet(pos,legal) : Line{mates(pos,true),{},{}};
        if(line.key) {
          auto text = pos.fen() + "|" + move_to_uci(line.key);
          if(harder) text += " " + move_to_uci(line.defense) + " " + move_to_uci(line.finish);
          return text;
        }
      }
      int total=0;
      Move chosen;
      for(int i=0;i<legal.size();i++){
        const Move m=legal[i];
        auto p=type_of(pos.moved_piece(m));
        bool center=file_of(m.to())>=2&&file_of(m.to())<=5;
        int weight=2 + (p==PAWN && center) + (pos.is_capture(m)?4:0) +
          (p==KING && !pos.in_check()? -1:0) + (pos.gives_check(m)? 4:0) +
          (p==KNIGHT && ply<8 && center ? 2:0);
        total+=weight;
        if(below(total)<unsigned(weight)) chosen=m;
      }
      pos.make(chosen);
    }
  }
  std::abort();
}
}

int main(){
  BB::init(); Zobrist::init();
  std::puts("[");
  for(int i=0;i<366;i++)
    std::printf("  \"%s\"%s\n",build(i).c_str(),i==365?"":",");
  std::puts("]");
}
