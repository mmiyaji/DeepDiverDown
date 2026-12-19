# Redis Cluster: Slot Placement and Asynchronous Replication <!-- ddd-anchor:redis-cluster%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88%E9%85%8D%E7%BD%AE%E3%81%A8%E9%9D%9E%E5%90%8C%E6%9C%9F%E8%A4%87%E8%A3%BD -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Redis Cluster assigns 16,384 hash slots to primary nodes. A slot is normally determined by CRC16(key) modulo 16,384; a hash tag can restrict hashing to part of the key. The slot count is not the number of copies of the data.

## 2. Internals and Processing <!-- ddd-anchor:2-%E5%86%85%E9%83%A8%E6%A7%8B%E9%80%A0%E3%81%A8%E5%87%A6%E7%90%86 -->

The client sends a request to the node that owns the slot and handles MOVED and ASK redirects when placement changes, among other cases. Multi-key operations have constraints even when keys share one slot. Examine slot migration, failover, and client adaptation separately.

## 3. Operations and Constraints <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E3%81%A8%E5%88%B6%E7%B4%84 -->

Replication from primary to replica is asynchronous by default. After a disconnect, a replica can partially resynchronize if the replication ID and offset match and the backlog covers the missing range. Otherwise it needs a full sync. WAIT lets the client check how many replicas acknowledged the write, but does not guarantee strong consistency or prevent write loss during a failure.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Run multiple Redis processes on a single Linux host to learn about slot placement across primaries and replicas. A single host provides no host-level fault isolation. The user manages Redis processes, configuration, authentication, networking, disks, and backups. This example is based on official documentation; it has not been tested in a real deployment.

| Role | Component |
|---|---|
| Client | Redis Protocol Client |
| Processing and Storage | Redis Cluster Test Environment on Linux |
| Configuration and Operations | User-Managed Linux and Redis |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Redis Cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
- [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
- [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
