# Azure Data Factory data integration architecture <!-- ddd-anchor:azure-data-factory-%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E7%B5%B1%E5%90%88%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
This Azure Data Factory (ADF) pipeline copies external order files, transforms them with Mapping Data Flow, and writes them to Azure Data Lake Storage. ADF is an Azure service that orchestrates data movement, transformation, and control. This diagram covers Azure Data Factory, not Data Factory in Microsoft Fabric.

Source: [Introduction to Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/introduction).

## 2. Pipelines and activities <!-- ddd-anchor:2-%E3%83%91%E3%82%A4%E3%83%97%E3%83%A9%E3%82%A4%E3%83%B3%E3%81%A8%E3%82%A2%E3%82%AF%E3%83%86%E3%82%A3%E3%83%93%E3%83%86%E3%82%A3 -->
A pipeline is a logical grouping for one unit of work. Its activities can run sequentially or in parallel. Here, Copy Activity ingests source data, and the following Data Flow activity transforms it.

Source: [Pipelines and activities](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipelines-activities).

## 3. Linked services and datasets <!-- ddd-anchor:3-linked-service-%E3%81%A8-dataset -->
A linked service defines a connection to a data store or compute service. A dataset references an input or output such as a file, folder, or table within a store. In this copy and transformation example, dataset and connection definitions identify the data to read and write.

Source: [Linked services](https://learn.microsoft.com/en-us/azure/data-factory/concepts-linked-services).

## 4. Integration runtime and transformations <!-- ddd-anchor:4-integration-runtime-%E3%81%A8%E5%A4%89%E6%8F%9B -->
An integration runtime (IR) provides compute between activities and linked services, handling data movement and activity dispatch. Mapping Data Flow runs on an ADF-managed Apache Spark cluster and scales the compute for the required transformations.

Sources: [Integration runtime](https://learn.microsoft.com/en-us/azure/data-factory/concepts-integration-runtime); [Introduction](https://learn.microsoft.com/en-us/azure/data-factory/introduction).

## 5. Triggers and monitoring <!-- ddd-anchor:5-%E3%83%88%E3%83%AA%E3%82%AC%E3%83%BC%E3%81%A8%E7%9B%A3%E8%A6%96 -->
A pipeline can run on demand or be started by a schedule or event trigger. The ADF monitoring view shows pipeline and activity run status. To view diagnostic logs in Log Analytics, configure diagnostic settings to send the selected logs to a workspace.

Sources: [Introduction to Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/introduction); [Pipelines and activities](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipelines-activities).

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
In the diagram, a trigger starts the pipeline. Copy Activity writes the order files to the ADLS Gen2 raw path. Mapping Data Flow reads those files and writes curated data. The raw path is input to the next activity, not Copy Activity’s optional staging storage. ADF monitors run status; the example also forwards logs through diagnostic settings.

Source: [Pipelines and activities](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipelines-activities).

## 7. References <!-- ddd-anchor:7-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Introduction to Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/introduction)
- [Pipelines and activities](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipelines-activities)
- [Linked services](https://learn.microsoft.com/en-us/azure/data-factory/concepts-linked-services)
- [Integration runtime](https://learn.microsoft.com/en-us/azure/data-factory/concepts-integration-runtime)

## 8. Example implementation: ADF and Azure Data Lake Storage Gen2 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Badf-%E3%81%A8-azure-data-lake-storage-gen2 -->

Uses Azure Integration Runtime to copy order files from Azure Blob Storage into ADLS Gen2, keeping the raw and curated data in separate areas.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Order files | Azure Blob Storage input container | Location where order files arrive. |
| Scheduled start condition, data workflow, and file copy | ADF schedule trigger, pipeline, and Copy Activity | Starts the copy on a schedule and runs the dependent transformation after it succeeds. |
| Activity runtime and column and type transformations | Azure Integration Runtime and Mapping Data Flow | Moves data for the copy and applies mapping transformations on managed Spark. |
| Staged order files and curated data destination | ADLS Gen2 raw and curated paths | Stores intermediate raw files and curated data in separate paths. |
| Run status monitoring | Azure Monitor Logs（Log Analytics） | Inspect pipeline and activity run logs forwarded by diagnostic settings. |

The following components are added in this implementation.

- Linked services and datasets. Declare input and output connections and paths for the copy and transformation activities.

Provide access to storage in the same Azure subscription and configure authentication to Blob Storage and ADLS Gen2 in the linked services. Copy Activity uses Azure IR to transfer files from Blob Storage to the ADLS Gen2 raw path. After the copy succeeds, Mapping Data Flow reads raw files on managed Spark in Azure IR, transforms columns and types, and writes to curated. ADF diagnostic settings forward run logs to a Log Analytics workspace, where they can be viewed in Azure Monitor Logs.

- [Run Copy Activity](https://learn.microsoft.com/en-us/azure/data-factory/copy-activity-overview)
- [Send ADF logs to Azure Monitor](https://learn.microsoft.com/en-us/azure/data-factory/monitor-configure-diagnostics)

Official documentation

- [Introduction to Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/introduction)
- [Pipelines and activities](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipelines-activities)
- [Linked services](https://learn.microsoft.com/en-us/azure/data-factory/concepts-linked-services)
- [Integration runtime](https://learn.microsoft.com/en-us/azure/data-factory/concepts-integration-runtime)
- [Monitor Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/monitor-data-factory)

This representative configuration combines official documentation and has not been deployment-tested. Microsoft operates the Azure IR, Data Flow Spark, Storage, and Monitor service infrastructure. Users manage pipelines, IR and Data Flow compute settings, connections and authentication, storage data and permissions, and diagnostic settings. The configuration does not assume direct access to managed Spark hosts. Actual networking, authentication, and pricing settings are unspecified. The AWS-specific management.type is not reused for Azure.

- [Mapping Data Flow overview](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-overview)

- [Pipeline runs and triggers](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipeline-execution-triggers)
- [ADF and Fabric Data Factory comparison](https://learn.microsoft.com/en-us/fabric/data-factory/compare-fabric-data-factory-and-azure-data-factory)
