# H3: Cell IDs, Hierarchy, and Aggregation <!-- ddd-anchor:h3%E3%82%BB%E3%83%AB-id%E9%9A%8E%E5%B1%A4%E9%9B%86%E8%A8%88 -->

## 1. Scope and Inputs <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%85%A5%E5%8A%9B -->

An H3Index is a 64-bit integer. Its mode distinguishes cells, edges, vertices, and other index types. In cell mode, fields encode the resolution, base cell, and hierarchical digits. The string form is the hexadecimal representation of that integer, not a database index structure.

## 2. Storage and Reads <!-- ddd-anchor:2-%E4%BF%9D%E5%AD%98%E3%81%A8%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

H3 divides the globe into cells at multiple resolutions. Each resolution includes 12 pentagons, so the grid is not made up exclusively of hexagons. Use cell IDs at the same resolution for aggregation and joins. In h3-py 4.x, call latlng_to_cell(lat, lng, res).

## 3. Constraints and Operations <!-- ddd-anchor:3-%E5%88%B6%E7%B4%84%E3%81%A8%E9%81%8B%E7%94%A8 -->

Parent–child relationships are exact in the logical index, but geographic containment across resolutions is approximate. Matching cell IDs alone does not guarantee an exact distance or point-in-polygon result. Generate candidates that account for objects near boundaries; when exact results are needed, recheck the original coordinates with precise spatial predicates.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

The user runs h3-py in Python on Linux, converts coordinates to cell IDs, and aggregates the files. Exact boundary checks are implemented separately. This representative diagram is based on public documentation, not a deployment whose operation or fault tolerance has been verified in a specific environment. Behavior varies by configuration and version.

| Role | Component |
|---|---|
| Execution and Processing | Python and h3-py on Linux |
| Data and Configuration | User-managed storage and configuration |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [H3 Cell Index](https://h3geo.org/docs/library/index/cell/)
- [H3 overview](https://h3geo.org/docs/core-library/overview/)
- [H3 indexing](https://h3geo.org/docs/highlights/indexing/)
- [h3-py](https://uber.github.io/h3-py/)
