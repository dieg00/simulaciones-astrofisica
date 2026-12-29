#!/bin/bash
# Compila motor.c a WebAssembly (clang + wasm-ld). Sin SIMD ni atajos de coma flotante: el resultado tiene que ser identico en todas partes.
cd "$(dirname "$0")" && clang --target=wasm32 -nostdlib -ffreestanding -O3 -ffp-contract=off -fno-math-errno -fno-builtin-memset -fno-builtin-memcpy -fvisibility=hidden -Wl,--no-entry -Wl,--strip-all -Wl,--export-dynamic -Wl,-z,stack-size=65536 -o motor.wasm motor.c
