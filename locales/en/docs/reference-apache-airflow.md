# Apache Airflow Workflow Architecture <!-- ddd-anchor:apache-airflow-%E3%81%AE%E3%83%AF%E3%83%BC%E3%82%AF%E3%83%95%E3%83%AD%E3%83%BC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Shows how DAG and task dependencies schedule ingestion, transformation, and quality checks.

Source: [Architecture Overview](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html)

## 2. DAGs and tasks <!-- ddd-anchor:2-dag-%E3%81%A8-task -->
A DAG describes tasks and their dependencies, defining execution order and data flow. Tasks can fetch or analyze data or start work in another system.

## 3. Scheduler and executor <!-- ddd-anchor:3-scheduler-%E3%81%A8-executor -->
The scheduler triggers scheduled work and submits tasks to the executor. Executor types and execution models vary by configuration.

## 4. Execution and retries <!-- ddd-anchor:4-%E5%AE%9F%E8%A1%8C%E3%81%A8%E5%86%8D%E8%A9%A6%E8%A1%8C -->
Workers run tasks and retry failures according to the configured retry policy. The metadata database stores DAG definitions and execution state.

## 5. Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
The diagram has eight nodes: DAG, Scheduler, Executor, Worker, Metadata DB, Raw ingest, Transform, and Quality check. It shows dependency order and retries after failure.

## 6. References <!-- ddd-anchor:6-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Architecture Overview](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html)

## 7. Implementation example: Airflow CeleryExecutor and Redis <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bairflow-celeryexecutor-%E3%81%A8-redis -->

This example separates the Airflow 3 scheduler and Celery workers and queues tasks in Redis. A dedicated process parses DAGs, and task state is stored in the metadata database through the Execution API.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Workflow dependency graph | Python DAG file | Defines ingestion, transformation, and validation tasks and their dependencies. |
| Scheduling and task dispatch | Airflow scheduler and CeleryExecutor | Checks task dependencies and sends runnable tasks to Redis. |
| Task execution, raw data ingestion, transformation, and quality checks | Airflow Celery worker and three workflow tasks | Takes tasks from the queue and runs them with their required libraries and connections. |
| Execution metadata storage | Airflow API server and PostgreSQL metadata database | The Execution API receives task state and records it in the metadata database. |

The following components are added in this implementation.

- Redis broker for Celery. Queues execution requests from CeleryExecutor. Airflow execution history is stored in the metadata database.
- The Airflow DAG processor parses Python DAG files and writes serialized DAG definitions to the metadata database. The scheduler uses those definitions to schedule tasks.

Official documentation

- [Airflow Architecture Overview](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html)
- [Airflow Celery Executor](https://airflow.apache.org/docs/apache-airflow-providers-celery/stable/celery_executor.html)
- [DAG Serialization](https://airflow.apache.org/docs/apache-airflow/stable/dag-serialization.html)
- [Airflow Security Model](https://airflow.apache.org/docs/apache-airflow/stable/security/security_model.html)

This example uses the official Docker Compose setup as a starting point. Containers on a local host run Airflow, Redis, and PostgreSQL, and tasks work with inputs and outputs on a shared volume. The added workflow tasks and shared volume have not been tested. The official setup is for learning and exploration and does not guarantee production security. [Airflow Docker Compose](https://airflow.apache.org/docs/apache-airflow/stable/howto/docker-compose/index.html)

## 8. Implementation example: provisioned Amazon MWAA, Fargate, and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E3%83%97%E3%83%AD%E3%83%93%E3%82%B8%E3%83%A7%E3%83%B3%E3%83%89%E5%9E%8B-amazon-mwaafargates3 -->

This example uses Airflow 2 and CeleryExecutor in a provisioned Amazon MWAA environment to ingest order data from S3, transform it, and run quality checks. It does not depict Amazon MWAA Serverless.

| Function | Component |
| --- | --- |
| Dependency graph | DAG file stored in S3 in the customer's account. |
| Task dispatch | Scheduler and CeleryExecutor on AWS-managed Fargate, together with SQS. |
| Ingestion, transformation, and quality checks | Airflow tasks running on MWAA Fargate workers. |
| Execution metadata | AWS-managed Aurora PostgreSQL. |
| Data and logs | Stores order data in the customer's S3 bucket and sends environment logs to CloudWatch Logs. |

Pin DAG and Python dependencies to the target MWAA Airflow version. Keep operator IAM access separate from the MWAA execution role, and grant that role the necessary S3, SQS, and CloudWatch permissions. Environment components connect privately to the AWS-managed metadata database.

Official documentation

- [Amazon MWAA networking and components](https://docs.aws.amazon.com/mwaa/latest/migrationguide/mwaa-architecture.html)
- [Amazon MWAA overview](https://docs.aws.amazon.com/mwaa/latest/userguide/what-is-mwaa.html)
- [Amazon MWAA execution role](https://docs.aws.amazon.com/mwaa/latest/userguide/mwaa-create-role.html)

In this provisioned MWAA example, AWS operates the Fargate infrastructure for the scheduler and workers, the task queue, and the metadata database. Customers configure the environment, DAGs, dependencies, execution role, and access to the Airflow UI and API; they do not directly manage the database or internal containers. The example uses separate input and output prefixes in one bucket and was assembled from documentation; it has not been tested. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [Amazon MWAA Serverless concepts](https://docs.aws.amazon.com/mwaa/latest/mwaa-serverless-userguide/mwaas-concepts.html)
