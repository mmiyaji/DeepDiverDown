# Azure Data Factory: Pipeline runs and integration runtime <!-- ddd-anchor:azure-data-factory%E3%83%91%E3%82%A4%E3%83%97%E3%83%A9%E3%82%A4%E3%83%B3%E5%AE%9F%E8%A1%8C%E3%81%A8-integration-runtime -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Shows how a trigger starts a pipeline run and how activities are assigned to an integration runtime (IR). It covers Azure IR, self-hosted IR, and Azure-SSIS IR, and distinguishes the control flow from the data path.

## 2. Triggers and pipeline runs <!-- ddd-anchor:2-%E3%83%88%E3%83%AA%E3%82%AC%E3%83%BC%E3%81%A8%E3%83%91%E3%82%A4%E3%83%97%E3%83%A9%E3%82%A4%E3%83%B3%E5%AE%9F%E8%A1%8C -->

A trigger starts a pipeline run from a schedule, an event, or another configured condition. A pipeline can also run on demand without a trigger definition. Each run gets a run ID and executes the activities defined in the pipeline.

## 3. Types of activities <!-- ddd-anchor:3-%E3%82%A2%E3%82%AF%E3%83%86%E3%82%A3%E3%83%93%E3%83%86%E3%82%A3%E3%81%AE%E7%A8%AE%E9%A1%9E -->

Activities fall into three categories: data movement, data transformation, and control. Control activities determine how the pipeline progresses through dependencies, branches, and loops. Copy Activity is a data movement activity and is assigned to an IR at runtime.

## 4. Integration runtime roles <!-- ddd-anchor:4-integration-runtime-%E3%81%AE%E5%BD%B9%E5%89%B2 -->

A linked service can specify the IR used to reach its endpoint. Copy Activity resolves one runtime from the source and sink. When different types are specified, self-hosted IR takes precedence, followed by Azure IR in an ADF managed virtual network and then global Azure IR. For a copy between two private stores using self-hosted IR, point both linked services to the same IR instance. The table summarizes the runtime roles.

| IR | Primary role |
| --- | --- |
| Azure IR | Copy between public endpoints, run Data Flow, and dispatch activities. In a managed virtual network, it can also connect to supported data stores over Private Link. |
| Self-hosted IR | Copies data and dispatches supported activities for stores on a private network. Runs on a customer-provided Windows machine and does not host Mapping Data Flow Spark compute. |
| Azure-SSIS IR | Runs SSIS packages. |

## 5. Control flow and data movement paths <!-- ddd-anchor:5-%E5%88%B6%E5%BE%A1%E3%83%95%E3%83%AD%E3%83%BC%E3%81%A8%E3%83%87%E3%83%BC%E3%82%BF%E7%A7%BB%E5%8B%95%E3%81%AE%E7%B5%8C%E8%B7%AF -->

In the diagram, control passes from the trigger through the pipeline run to Copy Activity, for which ADF resolves an IR. ADF keeps orchestrating the pipeline according to dependencies and run outcomes after that selection. The chosen IR reads and writes the files or rows at the data stores; this is separate from the control path. The diagram shows a self-hosted IR copy from a private network to the cloud and an Azure IR cloud-to-cloud copy.

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Copy a table from an internal database to cloud storage. The trigger starts the run. A Copy Activity whose dependencies have been satisfied is assigned to the self-hosted IR specified by the linked service.

## 7. Example implementation: ADF and three kinds of IR <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Badf-%E3%81%A8-3-%E7%A8%AE%E9%A1%9E%E3%81%AE-ir -->

Define triggers, pipelines, and linked services in Azure Data Factory. Azure IR handles cloud-to-cloud copying; self-hosted IR on a customer-provided machine reads from the private network. Assign SSIS packages to Azure-SSIS IR.

| Function | Component |
| --- | --- |
| Trigger, pipeline run, control activity, and linked service | ADF triggers and pipelines |
| Copy Activity | ADF Copy Activity |
| Azure IR | Azure IR |
| Self-hosted IR | IR machine on a private network |
| Azure-SSIS IR | Azure-SSIS IR |
| Cloud data store | Azure Blob Storage |
| Data store on a private network | Internal database |

Microsoft operates ADF service infrastructure, including Azure IR compute. Users manage pipeline and linked service definitions, IR settings, the machines hosting self-hosted IR and their updates, and data and permissions in the stores. The AWS-specific `management.type` is not reused for Azure. This representative configuration combines official documentation and has not been deployment-tested.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The internal IR assignment mechanism, parallelism, network routes between IRs and stores, and pricing are unverified. The diagram does not show Azure-SSIS IR’s data path to its stores.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Pipeline execution and triggers in Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/concepts-pipeline-execution-triggers)
- [Integration runtime in Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/concepts-integration-runtime)
- [Create a self-hosted integration runtime](https://learn.microsoft.com/en-us/azure/data-factory/create-self-hosted-integration-runtime)
