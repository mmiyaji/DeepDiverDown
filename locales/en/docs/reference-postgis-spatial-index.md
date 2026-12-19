# PostGIS: Spatial Indexes and Exact Predicates <!-- ddd-anchor:postgis%E7%A9%BA%E9%96%93%E7%B4%A2%E5%BC%95%E3%81%A8%E5%8E%B3%E5%AF%86%E3%81%AA%E5%88%A4%E5%AE%9A -->

## 1. Scope and Inputs <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%85%A5%E5%8A%9B -->

PostGIS geometry uses planar calculations; geography uses geodetic coordinates. For geometry ST_DWithin, both inputs must have the same SRID and the distance is in the units of the associated coordinate reference system. For example, EPSG:4326 geometry uses degrees, whereas geography uses meters and defaults to a spheroid for ST_DWithin. ST_SetSRID sets the identifier; ST_Transform transforms the coordinates.

## 2. Storage and Reads <!-- ddd-anchor:2-%E4%BF%9D%E5%AD%98%E3%81%A8%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

A GiST spatial index narrows candidates by bounding box. Overlapping boxes do not necessarily mean the actual shapes intersect. Index-aware predicates such as ST_Intersects and ST_DWithin evaluate the original shapes for the candidates. This is not a bounding-box-only check, but it does not mean every function uses zero tolerance. For example, geography [ST_Intersects](https://postgis.net/docs/ST_Intersects.html) uses a sphere and a tolerance of about 0.00001 meter.

## 3. Constraints and Operations <!-- ddd-anchor:3-%E5%88%B6%E7%B4%84%E3%81%A8%E9%81%8B%E7%94%A8 -->

The actual query plan depends on indexes, statistics, and selectivity. ST_DWithin includes an index-aware comparison, but the planner does not always choose an index scan. Check boundaries, polar regions, the international date line, invalid geometries, and SRID differences as well.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

The user operates PostgreSQL with PostGIS and a GiST index on Linux. The SQL ST_DWithin predicate both finds candidates and checks distance. The diagram illustrates a representative setup based on public documentation, not a deployment whose operation or fault tolerance has been tested in a specific environment. Behavior varies by configuration and version.

| Role | Component |
|---|---|
| Execution and Processing | PostgreSQL and PostGIS GiST on Linux |
| Data and Configuration | User-managed storage and configuration |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [PostGIS Spatial Indexing](https://postgis.net/workshops/postgis-intro/indexing.html)
- [PostGIS ST_DWithin](https://postgis.net/docs/ST_DWithin.html)
- [Geometry or Geography](https://postgis.net/documentation/faq/geometry-or-geography/)
