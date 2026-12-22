#!/bin/bash
# uso: cc.sh programa  -> compila gen/programa.c en out/programa
cd "$(dirname "$0")/.." && clang -O3 -march=native -fno-math-errno -fno-trapping-math -mprefer-vector-width=512 $2 gen/$1.c -o out/$1 -lm
