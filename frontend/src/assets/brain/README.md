# brain.bin

Cortical surface used by `components/migraines/BrainModel.tsx`.

Derived from the `fsaverage5` surface and the Desikan-Killiany (`aparc`) labels
shipped with the [ENIGMA Toolbox](https://github.com/MICA-MNI/ENIGMA). The
labels are merged into lobes, and "vertex" is an ellipse around the crown.

Layout, little-endian, for `N` vertices and `M` indices:

| Type          | Content                                                       |
| ------------- | ------------------------------------------------------------- |
| `uint32` × 2  | `N`, `M`                                                      |
| `int16` × 3N  | positions in 0.01 mm (x right, y front, z up)                 |
| `uint16` × M  | triangle indices                                              |
| `uint8` × N   | 0 none, 1 frontal, 2 parietal, 3 temporal, 4 occipital, 5 vertex |
| `uint8` × N   | fold shading, 128 = flat, lower = deeper in a sulcus          |

## License

ENIGMA Toolbox, BSD 3-Clause:

> BSD 3-Clause License
>
> Copyright (c) 2020, saratheriver
> All rights reserved.
>
> Redistribution and use in source and binary forms, with or without
> modification, are permitted provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice, this
>    list of conditions and the following disclaimer.
>
> 2. Redistributions in binary form must reproduce the above copyright notice,
>    this list of conditions and the following disclaimer in the documentation
>    and/or other materials provided with the distribution.
>
> 3. Neither the name of the copyright holder nor the names of its
>    contributors may be used to endorse or promote products derived from
>    this software without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
> AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
> IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
> DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
> FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
> DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
> SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
> CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
> OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
> OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
