# H3 Geospatial Index <!-- ddd-anchor:h3-%E5%9C%B0%E7%90%86%E7%A9%BA%E9%96%93%E3%82%A4%E3%83%B3%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
H3 is a discrete grid system that represents a sphere using hierarchical cells. The grid contains hexagons and 12 pentagons at every resolution. H3Index is a 64-bit integer representing cells, directed edges, and other entities. An H3 cell ID is not itself a database lookup index such as GiST.

## 2. Points and Aggregation <!-- ddd-anchor:2-%E7%82%B9%E3%81%A8%E9%9B%86%E8%A8%88 -->
Derive a cell from latitude, longitude, and resolution, then aggregate and join locations using cell IDs at the same resolution. Resolution affects granularity, cell count, and boundary error. Check the argument order and coordinate reference system for each API. Sharing a cell does not imply exact distance or containment.

## 3. Hierarchy and Boundaries <!-- ddd-anchor:3-%E9%9A%8E%E5%B1%A4%E3%81%A8%E5%A2%83%E7%95%8C -->
Parent–child relationships are exact in the logical index, but geographic containment across resolutions is approximate. Choose neighborhood operations or polygonToCells to suit the query, and account for omissions from polygon boundaries, holes, and cell-center inclusion rules. For exact results, check the original coordinates with spatial predicates.

## 4. Example Implementation: Python and H3 <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bpython-%E3%81%A8-h3 -->
On a Linux host managed by the user, read a GPS file through the Python H3 bindings, record cell IDs and attributes, then count records per cell and export the results. The library runs inside the application; it is not a separate server. Verify the version, API, and input coordinates in the runtime environment.

| Role | Implementation |
|---|---|
| Input | GPS File |
| Conversion | Python H3 Library |
| Aggregation and Export | Python and Output File |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [H3 overview](https://h3geo.org/docs/core-library/overview/)
- [H3 indexing](https://h3geo.org/docs/highlights/indexing/)
- [H3 region functions](https://h3geo.org/docs/api/regions/)
- [H3 terminology](https://h3geo.org/docs/library/terminology/)
- [h3-py documentation](https://uber.github.io/h3-py/)
