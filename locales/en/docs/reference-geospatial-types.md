# Geospatial data types and spatial queries <!-- ddd-anchor:%E5%9C%B0%E7%90%86%E7%A9%BA%E9%96%93%E3%83%87%E3%83%BC%E3%82%BF%E5%9E%8B%E3%81%A8%E7%A9%BA%E9%96%93%E6%A4%9C%E7%B4%A2 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
This reference covers locations, paths, polygons, and queries by distance or intersection. Data formats (GeoJSON / WKT / WKB), coordinate reference systems (CRSs), data types, and indexes are separate concepts. An SRID identifies a coordinate reference system.

## 2. Data types and coordinate systems <!-- ddd-anchor:2-%E5%9E%8B%E3%81%A8%E5%BA%A7%E6%A8%99%E7%B3%BB -->
PostGIS geometry uses planar calculations, and ST_DWithin takes distances in the units defined by the CRS. For EPSG:4326 geometry, those units are degrees, not meters. Geography uses geodetic coordinates: ST_DWithin takes meters and defaults to a spheroid. For geometry, the two inputs to ST_DWithin must have the same SRID. ST_SetSRID changes the identifier, not the coordinates; ST_Transform transforms the coordinates. Geography and geometry differ in supported functions and performance.

## 3. How spatial queries work <!-- ddd-anchor:3-%E6%A4%9C%E7%B4%A2%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->
A GiST spatial index filters candidates by bounding box, then the predicate is evaluated on the original shapes. Overlapping boxes alone do not guarantee that the actual shapes intersect. ST_DWithin includes a comparison that can use a suitable index, but the plan depends on the data and statistics.

## 4. Example implementation: PostGIS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bpostgis -->
PostgreSQL with PostGIS on Linux stores locations as geography and searches within a radius with a GiST index and ST_DWithin. The client, database process, and disks are user-managed in this representative deployment, which has not been validated in operation.

| Role | Implementation |
|---|---|
| Input | SQL client |
| Data types and distance | geography / ST_DWithin |
| Candidate | GiST index |
| Results | SQL results |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [PostGIS Geometry or Geography](https://postgis.net/documentation/faq/geometry-or-geography/)
- [PostGIS ST_DWithin](https://postgis.net/docs/ST_DWithin.html)
- [PostGIS Spatial Indexing](https://postgis.net/workshops/postgis-intro/indexing.html)
