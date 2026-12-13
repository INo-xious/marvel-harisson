// Run the original deterministic attack-table initialization once at build
// time. Bake the resulting 128 multipliers into the browser module.
#include "bitboard.h"
#include <cstdio>
int main() {
  BB::init();
  for (auto ptr : {RookMagics, BishopMagics})
    for (int i=0; i<64; ++i)
      std::printf("0x%llxULL,", (unsigned long long)ptr[i].magic);
}
