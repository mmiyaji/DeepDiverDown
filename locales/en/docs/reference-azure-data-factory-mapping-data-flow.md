# Azure Data Factory: Running Mapping Data Flow <!-- ddd-anchor:azure-data-factorymapping-data-flow-%E3%81%AE%E5%AE%9F%E8%A1%8C -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This reference covers Azure Data Factory Mapping Data Flow, where a pipeline activity runs sources, transformations, and sinks on managed Spark. It includes Azure IR compute settings, cluster startup, and TTL. Fabric Dataflow Gen2 also offers Spark-based Mapping Data Flow transforms, but its execution and connection setup are outside this diagram’s scope.

## 2. Data Flow activity <!-- ddd-anchor:2-data-flow-%E3%82%A2%E3%82%AF%E3%83%86%E3%82%A3%E3%83%93%E3%83%86%E3%82%A3 -->

Add a Data Flow activity to a pipeline and choose the data flow definition and Azure IR to use. The data flow definition is a graph that connects sources, transformations, and sinks.

## 3. Azure IR compute settings <!-- ddd-anchor:3-azure-ir-%E3%81%AE%E3%82%B3%E3%83%B3%E3%83%94%E3%83%A5%E3%83%BC%E3%83%86%E3%82%A3%E3%83%B3%E3%82%B0%E8%A8%AD%E5%AE%9A -->

Configure compute type, core count, and time to live (TTL) on Azure IR. These settings determine the size of the Spark cluster used for the run and how long to keep it afterward.

## 4. Starting and reusing Spark clusters <!-- ddd-anchor:4-spark-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%81%AE%E8%B5%B7%E5%8B%95%E3%81%A8%E5%86%8D%E5%88%A9%E7%94%A8 -->

ADF provisions Spark using the Azure IR settings and manages the cluster; users do not access the hosts directly. A TTL can allow sequential Data Flow activities to reuse warm compute. Each activity remains isolated and gets a new Spark context for each execution. Parallel Data Flow activities run on separate Spark clusters. Startup time and whether reuse occurs in this configuration have not been tested.

## 5. From source through transformations to sink <!-- ddd-anchor:5-%E3%82%BD%E3%83%BC%E3%82%B9%E3%81%8B%E3%82%89%E5%A4%89%E6%8F%9B%E3%82%B7%E3%83%B3%E3%82%AF%E3%81%BE%E3%81%A7 -->

The source transformation reads input from its data store, the cluster applies transformations, and the sink writes to the output store. Examples of transformations include filters, joins, aggregates, and derived columns.

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

The activity specifies the data flow definition and Azure IR. The runtime starts a cluster according to its settings. With TTL and sequential execution, it can reuse warm compute and submit the graph to a new Spark context. Spark reads the source and applies the transformations, then the sink writes the output.

## 7. Example implementation: ADF Azure IR and ADLS Gen2 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Badf-%E3%81%AE-azure-ir-%E3%81%A8-adls-gen2 -->

An ADF pipeline runs the Data Flow activity. Azure IR compute settings determine the ADF-managed Spark cluster used to read raw data from ADLS Gen2, transform it, and write it to curated.

| Function | Component |
| --- | --- |
| Data Flow activity and data flow definition | ADF pipeline and data flow definition |
| Azure IR compute settings | Azure IR |
| Spark cluster | ADF-managed Spark cluster |
| Source, transformation, and sink | Data Flow stages on Spark |
| Input and output data stores | ADLS Gen2 raw and curated paths |

Microsoft operates the ADF service infrastructure, including the Spark cluster. Users control the data flow definition, Azure IR compute settings, and storage data and permissions. The AWS-specific `management.type` is not reused for Azure. This representative configuration combines official documentation and has not been deployment-tested.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Cluster startup time, reuse conditions, and details of how transformations are compiled for Spark have not been verified. Optimal core count, TTL, and partition count depend on data volume and transformations. Network routing and pricing are unspecified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Mapping data flows in Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-overview)
- [Mapping data flow performance and tuning guide](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-performance)
- [Data Flow activity in Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/control-flow-execute-data-flow-activity)

- [Data flow cluster reuse and parallel execution](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-performance-pipelines)
- [ADF and Fabric Data Factory comparison](https://learn.microsoft.com/en-us/fabric/data-factory/compare-fabric-data-factory-and-azure-data-factory)
