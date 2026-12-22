#!/bin/bash
# Compila motor.c a WebAssembly (clang + wasm-ld)
cd "$(dirname "$0")" && clang --target=wasm32 -nostdlib -ffreestanding -O3 -msimd128 -fno-math-errno -fno-trapping-math -fvisibility=hidden -Wl,--no-entry -Wl,--export-dynamic -Wl,-z,stack-size=1048576 -o motor.wasm motor.c
