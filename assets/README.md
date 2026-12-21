# Athlete pack

[athlete-v1.bin](athlete-v1.bin) is an optional, locally served model of an adult athlete wearing a fixed long-sleeved training suit and leggings. The pack contains mesh data and WebP textures only. No network code or external image references are embedded.

## Provenance

- [MakeHuman HM08](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data) provided the mesh, default rig weights, adult female macro targets and eyelid closure targets. Copyright credits include Manuel Bastioni, Data Collection AB, Joel Palmius and Jonas Hauquier. See [MakeHuman asset license](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md).
- [HumanForge asset distribution](https://github.com/abdulrehman043/humanforge/tree/b629cbc9106f0565c909c4fa15cd91e5c98b38cf/assets/human) provided the MakeHuman face atlas, grey eyes, high-poly eye geometry, eyebrow005, eyelashes01, ponytail01, bob01 and the hair bun by Rehmanpolanski. See the [asset credits and license](https://github.com/abdulrehman043/humanforge/blob/b629cbc9106f0565c909c4fa15cd91e5c98b38cf/LICENSE.ASSETS.md). The source assets are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Preparation

The mesh was shaped using the adult female macro targets (0.63 Caucasian, 0.21 African, 0.16 Asian, 0.35 additional muscle), in centimetres. The fitted garment surface was smoothed and bridged over the chest. The mesh ends at the shoe collars. Hand positions were curled toward the palms. Joint weights were combined into eleven transforms, retaining the four largest normalized weights per vertex. Hair and facial pieces were fitted with the source barycentric references and head-relative offsets. The face strip of the 2K female2 atlas was cropped and UV coordinates adjusted. The application supplies the suit materials, joint animation and secondary motion.

The first little-endian uint32 gives the padded byte length of a UTF-8 JSON header with joint anchors and named parts. Each array is described by byte offset from the payload start and byte count. Arrays start on four-byte boundaries. Indices use uint16, bone IDs and WebP data use bytes, other fields use float32. See [hdPack.js](../src/hdPack.js) and [graphics tests](../test/graphics.test.js).

The binary is a versioned build input. After changing the mesh, run `node tools/bake-visibility.mjs` from the project root. It samples 192 directions around the athlete and writes one byte per vertex to [visibility.bin](visibility.bin). The build embeds this shading data in both editions. Run `npm run check` after replacing the pack to copy it to the hosted site and update the size and SHA-256 expected by both editions.
