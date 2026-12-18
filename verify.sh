#!/bin/bash
set -eo pipefail
export OPENBLAS_NUM_THREADS=1 MPIR_CVAR_CH3_NETWORK_IFACE=lo MPICH_INTERFACE_HOSTNAME=127.0.0.1
node reference.mjs | python3 verify_structures.py
