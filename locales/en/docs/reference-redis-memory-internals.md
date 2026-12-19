# Redis: Data Types and In-Memory Structures <!-- ddd-anchor:redis%E3%83%87%E3%83%BC%E3%82%BF%E5%9E%8B%E3%81%A8%E3%83%A1%E3%83%A2%E3%83%AA%E5%86%85%E3%81%AE%E6%A7%8B%E9%80%A0 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Redis accesses typed values by key. OBJECT ENCODING is a command that shows the internal encoding used for a key, which is not the same as its externally visible data type. The internal representation depends on the Redis version, the shape of the data, and configuration.

## 2. Internals and Processing <!-- ddd-anchor:2-%E5%86%85%E9%83%A8%E6%A7%8B%E9%80%A0%E3%81%A8%E5%87%A6%E7%90%86 -->

Compact representations may be used, such as listpack for small Hashes and Sorted Sets, and intset for small Sets that contain only integers. When size or element-count thresholds are exceeded, the value may be converted to a different representation. Because the structures used for List, Set, and Sorted Set change between versions, do not assume that a given data type always uses a single encoding.

In Redis 7.2, a Hash using listpack encoding stores alternating fields and values. Redis converts it to a hash table keyed by field if the number of field–value pairs exceeds `hash-max-listpack-entries`, or the byte length of either a field or a value exceeds `hash-max-listpack-value`. intset can represent small integer-only Sets; it is not a Hash encoding. This trades a memory-efficient contiguous representation for a structure suited to individual lookups. This example is based on the Redis 7.2 source and does not necessarily apply to other versions or data types. Inspect actual keys with `OBJECT ENCODING key` and `MEMORY USAGE key`.

## 3. Operations and Constraints <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E3%81%A8%E5%88%B6%E7%B4%84 -->

Expiration removes keys based on TTL. Eviction selects keys based on maxmemory and its policy. These are separate mechanisms. RSS can differ from the memory Redis accounts for. Allow headroom for allocation overhead and fragmentation, replication and AOF buffers, and copy-on-write while a forked child is active.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

An example that sets up Redis on Linux, reads and writes keys, and uses OBJECT ENCODING and INFO memory to check internal representations and memory usage. The user manages the Redis process, configuration, authentication, networking, disks, and backups. The diagram is a representative example based on official documentation; it has not been verified in a real environment.

| Role | Component |
|---|---|
| Client | Redis Protocol Client |
| Processing and Storage | A single Redis process on Linux |
| Configuration and Operations | User-Managed Linux and Redis |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Memory Optimization](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/)
- [OBJECT ENCODING](https://redis.io/docs/latest/commands/object-encoding/)
- [Key eviction](https://redis.io/docs/latest/develop/reference/eviction/)
- [INFO](https://redis.io/docs/latest/commands/info/)
- [Redis 7.2 Hash implementation](https://github.com/redis/redis/blob/7.2/src/t_hash.c)
