# Apache Airflow: Task Execution with the Scheduler and Executor <!-- ddd-anchor:apache-airflowscheduler-%E3%81%A8-executor-%E3%81%AE%E3%82%BF%E3%82%B9%E3%82%AF%E5%AE%9F%E8%A1%8C -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This document follows the Scheduler as it advances a DAG Run and Task Instance, through execution by a Worker via the Executor, to recording the state in the metadata database. It is based on the stable Airflow documentation. Version-dependent details are explicitly marked as unverified.

## 2. Creating a DAG run <!-- ddd-anchor:2-dag-run-%E3%81%AE%E4%BD%9C%E6%88%90 -->

The scheduler runs as a persistent service, checks which DAGs need a new run, and creates those runs. It bases the first run on the earliest task `start_date`; later runs follow the DAG timetable. The scheduler uses serialized DAG definitions to make its decisions.

## 3. Selecting and submitting task instances <!-- ddd-anchor:3-task-instance-%E3%81%AE%E9%81%B8%E5%AE%9A%E3%81%A8%E6%8F%90%E5%87%BA -->

The scheduler examines DAG runs and marks task instances that are ready to run as scheduled. Before submitting them to the executor, it checks available pool slots and concurrency limits and moves the selected instances to queued. Row locks on the pool table (equivalent in purpose to `SELECT ... FOR UPDATE`) keep multiple schedulers from entering this enqueueing critical section at the same time.

A Task Instance typically transitions through `none` → `scheduled` → `queued` → `running` → `success`. On failure it transitions to `failed`, or to `up_for_retry` if retries remain. A task in `up_for_retry` is rescheduled later.

## 4. From the executor to the worker <!-- ddd-anchor:4-executor-%E3%81%8B%E3%82%89-worker-%E3%81%B8 -->

A task in the `queued` state has been assigned to an executor and is waiting for a worker. The executor type and execution model depend on configuration. With a queued executor, such as CeleryExecutor using a broker like Redis, workers take execution requests from the queue. This diagram does not cover paths without a queue.

## 5. Writing task state <!-- ddd-anchor:5-%E7%8A%B6%E6%85%8B%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

Workers run tasks and report their state. In this Airflow 3 example, the API server receives those reports through the Execution API and persists them in the metadata database. The Airflow 2 write path is outside the diagram’s scope. `scheduler_health_check_threshold` is the scheduler heartbeat threshold. Airflow checks which task instances from a stopped scheduler are eligible for recovery. It adopts the instances the executor can take over and resets the rest so that they can be scheduled again.

## 6. References <!-- ddd-anchor:6-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Airflow Scheduler](https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/scheduler.html)
- [Airflow Tasks](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/tasks.html)
- [Airflow Architecture Overview](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html)

## 7. Implementation example: self-hosted CeleryExecutor and Redis <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-celery-executor-%E3%81%A8-redis -->

Run the scheduler, API server, Celery worker, Redis, and PostgreSQL on self-managed Linux. CeleryExecutor runs inside the scheduler process, sends execution requests to Redis, and Celery workers take them from the queue.

| Function | Component |
| --- | --- |
| Metadata database | PostgreSQL |
| Create DAG runs and select task instances | Airflow Scheduler |
| Executor | CeleryExecutor in the scheduler |
| Queue for execution requests | Redis broker for Celery |
| Worker | Celery workers (one or more) |
| Task state endpoint | API server's Execution API |

Instance counts, broker redundancy, and behavior on real systems have not been tested. The connections use the same assumptions as the implementation example in the overview diagram.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Airflow Scheduler](https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/scheduler.html)
- [Airflow Celery Executor](https://airflow.apache.org/docs/apache-airflow-providers-celery/stable/celery_executor.html)
- [Airflow Architecture Overview](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html)

- [Airflow 3.4.1 Scheduler](https://airflow.apache.org/docs/apache-airflow/3.4.1/scheduler.html)
- [Airflow 3.4.1 orphan task recovery](https://github.com/apache/airflow/blob/3.4.1/airflow-core/src/airflow/jobs/scheduler_job_runner.py)
