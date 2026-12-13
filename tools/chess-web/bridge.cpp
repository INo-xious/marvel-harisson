// Willow Brook host for Marvelous 1.0. The web worker owns one instance.
// nnue.cpp has an internal network handle. Attach the trained parameters in
// place, avoiding a second full-size allocation and an emulated filesystem.
#include "nnue.cpp"
#include "bitboard.h"
#include "search.h"
#include "tt.h"

namespace NNUE {
Network trained;
static_assert(sizeof(trained) == 25200704);
void mount() { net = &trained; }
}

namespace {
char history[1024 * 6];
bool initialized = false;
}

extern "C" void* network() { return &NNUE::trained; }
extern "C" char* moves() { return history; }
extern "C" int boot() {
  if (!initialized) {
    BB::init();
    Zobrist::init();
    NNUE::mount();
    Search::init();
    TT.resize(8, 1);
    initialized = NNUE::active();
  }
  return initialized;
}

// No UCI shell, filesystem, arbitrary FEN or executable options. Recreate a
// legal position from the opening. Each slot contains one NUL-padded LAN move.
extern "C" int think(int count, int depth, int budget, int variations) {
  if (!initialized || count < 0 || count > 1024 || depth < 1 || depth > 16 ||
      budget < 1 || budget > 1200 || variations < 1 || variations > 3) return 0;
  Position pos;
  for (int i = 0; i < count; ++i) {
    char* s = history + 6*i;
    if (s[5]) return 0;
    auto m = uci_to_move(pos, s);
    if (!m) return 0;
    pos.make(m);
  }
  TT.clear(1);
  Search::new_game();
  Search::Limits limits;
  limits.depth = depth;
  limits.movetime = budget;
  limits.multiPV = variations;
  Search::start(pos, limits);
  Search::wait();
  return Search::last_result().best ? 1 : 0;
}
