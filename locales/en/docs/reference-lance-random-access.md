# Lance: Page structure and random access <!-- ddd-anchor:lance%E3%83%9A%E3%83%BC%E3%82%B8%E6%A7%8B%E9%80%A0%E3%81%A8%E3%83%A9%E3%83%B3%E3%83%80%E3%83%A0%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This page traces how a reader fetches values by row number (a take) within a single Lance file. It draws on the official File Format and Encoding Strategy specifications as of November 2026. Table versioning belongs to a separate layer and is outside scope.

## 2. Choosing a structural encoding <!-- ddd-anchor:2-%E6%A7%8B%E9%80%A0%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0%E3%81%AE%E4%BD%BF%E3%81%84%E5%88%86%E3%81%91 -->

Structural encoding changes the read path for a value. Mini-block is the default for small types. Except for the last block, each mini-block has a power-of-two number of values, with a target of less than 32 KiB after compression. The maximum defaults to 4,096 values per block and can be tuned. Full-zip is for values too large for mini-block but not large enough to justify one I/O operation per value; the specification uses 256 bytes as a guideline for the switch. Constant applies to pages with a single repeated scalar or all nulls and requires no value I/O. The legacy blob layout is intended for values around 1 MiB or larger and stores their locations and sizes in the page. The writer’s full selection criteria were not verified.

## 3. Take with mini-block <!-- ddd-anchor:3-mini-block-%E3%81%AE-take -->

At initialization, load per-block metadata (two bytes per block) into the search cache. Use the repetition index to map rows to items, then fetch the entire block containing the value with one read. Reading a whole block for a single value suits small values.

## 4. Take with full-zip <!-- ddd-anchor:4-full-zip-%E3%81%AE-take -->

Repetition levels, definition levels, and values are combined in a single buffer. An index stores a u64 offset per row, byte-packed into one, two, four, or eight bytes. For variable-width values, each range costs two I/O operations (index and data); fixed-width values need one. Keeping the index in memory reduces this to one I/O operation at the cost of memory. A full scan skips the index.

## 5. Take with blob <!-- ddd-anchor:5-blob-%E3%81%AE-take -->

The legacy position-and-size layout is designed to fetch one value from the out-of-line buffer with one read once the descriptor is available. The [Blob v2 specification](https://lance.org/format/table/blob/) defines Inline, Packed, Dedicated, External, and Managed descriptors. Writing Managed descriptors requires both reader and writer capability flags. The number of v2 reads depends on storage placement and caching; it is not uniformly one.

## 6. Search cache <!-- ddd-anchor:6-%E6%A4%9C%E7%B4%A2%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

Keep encoding and page locations in an LRU cache, populated at initialization. The initialization cost is expected to be amortized over the reader's lifetime. Cache limits and eviction details were not verified.

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Given row numbers, the reader uses the search cache to find the page. It reads a mini-block for small-value columns and uses the repetition index to locate the byte range in full-zip for larger values. For very large values, the legacy layout can read the out-of-line buffer once the descriptor is known; Blob v2 follows the recorded storage placement.

## 8. Implementation example: Ray workers and local storage on a self-managed server <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE-ray-%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC%E3%81%A8%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E3%83%87%E3%82%A3%E3%82%B9%E3%82%AF -->

On a self-managed Linux server, Ray workers use the Lance library to take rows from a Lance file on local NVMe storage. The Lance documentation lists lance-ray, but this setup was not tested and is not presented as a real deployment.

| Function | Component |
| --- | --- |
| Row-number request | Ray task |
| Leader | Lance library |
| Search cache | Worker memory |
| Page storage | Local file system |

## 9. Unverified details <!-- ddd-anchor:9-%E6%9C%AA%E7%A2%BA%E8%AA%8D%E3%81%AE%E4%BA%8B%E9%A0%85 -->

Performance figures such as the blog's one million IOPS are project-reported and were not independently verified. Column statistics and data skipping were not found in the body of the official specification. Lance 2.0 and 2.1 encoding details and unstable features such as planar encodings in 2.3 are outside scope.
