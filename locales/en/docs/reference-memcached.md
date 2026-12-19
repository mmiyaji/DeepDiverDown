# Distributed caching with Memcached <!-- ddd-anchor:memcached-%E3%81%AE%E5%88%86%E6%95%A3%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Memcached is a distributed cache that holds keys and values in memory. Applications check it first and fall back to the database on a miss. If a Memcached server fails, requests to its affected entries miss while other servers continue running. Based on official documentation as of November 2026.

[Memcached documentation: Caching Story](https://docs.memcached.org/tutorialcachingstory/)

## 2. Client-side distribution and independent servers <!-- ddd-anchor:2-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88%E5%81%B4%E3%81%AE%E5%88%86%E6%95%A3%E3%81%A8%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE%E7%8B%AC%E7%AB%8B -->

Memcached servers do not communicate with each other and each has a separate memory limit. The client chooses a destination per key from its server list. This example stores each key on one server, without server-to-server replication. The hashing algorithm depends on the client or proxy. The default TCP port is 11211 and can be changed.

[Performance and Efficiency](https://docs.memcached.org/serverguide/performance/)

## 3. Threads and hash table <!-- ddd-anchor:3-%E3%82%B9%E3%83%AC%E3%83%83%E3%83%89%E3%81%A8%E3%83%8F%E3%83%83%E3%82%B7%E3%83%A5%E8%A1%A8 -->

One thread accepts connections. Each worker thread uses its own libevent loop to handle clients. Threads share the cache through centralized locking. A hash table looks up keys and consumes memory outside the `-m` limit.

## 4. Slab allocator <!-- ddd-anchor:4-%E3%82%B9%E3%83%A9%E3%83%96%E3%82%A2%E3%83%AD%E3%82%B1%E3%83%BC%E3%82%BF -->

Cache memory configured with `-m` is divided into 1 MB pages by default. Each page belongs to a slab class and contains fixed-size chunks. An item uses a class that fits it. A page normally serves its assigned class, but slab reassignment or automove can move it between classes. Check deployed-version settings such as `-f`, the chunk-size growth factor between slab classes.

## 5. LRU and eviction <!-- ddd-anchor:5-lru-%E3%81%A8%E8%BF%BD%E3%81%84%E5%87%BA%E3%81%97 -->

Each slab class has its own LRU. If no chunk is free, look for expired items at the LRU tail first; otherwise evict an unexpired item.

With `-o lru_maintainer`, the LRU has HOT, WARM, and COLD segments. New items enter HOT; items read at least twice are treated as active. Active HOT items move to WARM, and active reads can bring COLD items back to WARM. HOT and WARM have caps relative to memory in the slab class, while COLD has no cap. With `-o temporary_ttl=N`, items whose TTL is at most N enter TEMP and are not evicted. A maintainer thread moves items asynchronously; the crawler reclaims expired items. The default segment ratios and whether current releases enable the feature by default were not verified.

[new_lru.txt](https://github.com/memcached/memcached/blob/master/doc/new_lru.txt)

## 6. Volatile storage and warm restart <!-- ddd-anchor:6-%E6%B0%B8%E7%B6%9A%E5%8C%96%E3%81%AA%E3%81%97%E3%82%A6%E3%82%A9%E3%83%BC%E3%83%A0%E3%83%AA%E3%82%B9%E3%82%BF%E3%83%BC%E3%83%88 -->

Normally Memcached holds values in memory only, so restarting loses them. Since 1.5.18, use `-e` with a file on a RAM disk to carry over the cache after a clean SIGUSR1 shutdown. Values remain in the mmap file and the hash table is rebuilt on restart. Changing `-m` or slab chunk sizes starts with an empty cache. Updates while the service is stopped are lost. The documentation says that even persistent memory with DAX is not crash-safe. Warm restart is incompatible with extstore.

[Warm Restart](https://docs.memcached.org/features/restart/)

## 7. External storage with extstore <!-- ddd-anchor:7-extstore-%E3%81%AB%E3%82%88%E3%82%8B%E5%A4%96%E9%83%A8%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

From 1.6.0, extstore can write values near the LRU tail to flash. The hash table, keys, metadata, and a roughly 12-byte header pointing to flash remain in RAM. Values are staged in a RAM write buffer and written sequentially to fixed-size pages, 64 MB by default. Values reread repeatedly in a short interval may be returned to RAM. Enable it with `-o ext_path=/path/to/file:SIZE`. Spinning disks are unsupported. Flashed items do not support incr, decr, append, or prepend; UDP is also unsupported. After restart the flash contents cannot be reused because their index existed only in RAM.

[Extstore](https://docs.memcached.org/features/flashstorage/)

## 8. Implementation example: two self-managed servers <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-2-%E5%8F%B0%E6%A7%8B%E6%88%90 -->

Run Memcached on two self-managed hosts and let the application client library select a server for each key. This is a representative topology, not a customer deployment.

| Role in the architecture | Implementation component |
| --- | --- |
| Application and client hash table | Application with client library |
| Database | Customer database |
| Memcached server A, worker threads, hash table, slab classes, and LRU | One Memcached process on a self-managed host |
| Memcached server B | Memcached process on a separate host |
| extstore | Optional local flash; enabling it was not verified |

See [Performance and Efficiency](https://docs.memcached.org/serverguide/performance/) and [Caching Story](https://docs.memcached.org/tutorialcachingstory/). The source does not verify host configuration, client-to-Memcached connectivity, or whether extstore is enabled.
- [Memcached server configuration](https://docs.memcached.org/serverguide/configuring/)
- [Memcached slab reassignment and automove](https://github.com/memcached/memcached/wiki/ReleaseNotes1411)
