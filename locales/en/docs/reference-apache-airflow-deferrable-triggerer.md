# Apache Airflow: Deferrable Tasks and the Triggerer <!-- ddd-anchor:apache-airflowdeferrable-%E3%82%BF%E3%82%B9%E3%82%AF%E3%81%A8-triggerer -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This document covers how a deferrable operator hands off its wait to the Triggerer and returns to a Worker when a completion event fires. It is based on the stable Airflow documentation. Version-dependent details are explicitly marked as unverified.

## 2. Releasing the Worker with defer() <!-- ddd-anchor:2-defer-%E3%81%A7-worker-%E3%82%92%E6%89%8B%E6%94%BE%E3%81%99 -->

Ordinary operators and sensors hold a worker slot while they wait. A deferrable operator calls `self.defer(trigger, method_name, kwargs, timeout)`, which raises `TaskDeferred` and removes the operator from the worker. The task instance enters `deferred`. While waiting, it occupies no worker slot and, by default, no pool slot. The original operator’s in-process state does not carry over. Use `method_name` to specify the continuation method and `kwargs` for any additional arguments to carry forward.

## 3. The Triggerer and asyncio <!-- ddd-anchor:3-triggerer-%E3%81%A8-asyncio -->

Triggers run in a separate triggerer process. At least one triggerer is needed in addition to the scheduler. A trigger is asynchronous Python code, allowing one process to run many triggers. Waiting calls must use `await`; blocking calls can stall the entire triggerer. The `run()` method emits a `TriggerEvent` using `yield`.

## 4. From the event to resumption <!-- ddd-anchor:4-%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E3%81%8B%E3%82%89%E5%86%8D%E9%96%8B%E3%81%BE%E3%81%A7 -->

For a normal resume event, Airflow saves the payload from the Triggerer’s TriggerEvent in the task instance’s next_kwargs and marks it scheduled. The scheduler queues it again, and a worker calls `method_name` (next_method) with `context` and `event`. The task completes if the continuation method returns successfully, but the method can defer again. If the `defer()` call’s `timeout` expires, the task instance fails. The `execution_timeout` covers the total execution time, including time spent deferred.

## 5. Constraints and redundancy <!-- ddd-anchor:5-%E5%88%B6%E7%B4%84%E3%81%A8%E5%86%97%E9%95%B7%E5%8C%96 -->

- Only class-based operators can defer. PythonOperator and TaskFlow functions cannot defer.
- Trigger `__init__` arguments must be serializable. A trigger may run more than once, so avoid side effects such as inserting database rows.
- Restart the triggerer after changing trigger code. A trigger cannot be defined in a DAG bundle.
- When multiple triggerers are running, they share work using locks and heartbeats. If one stops, its triggers are reassigned to another triggerer.
- The default capacity is 1,000 triggers per triggerer.

## 6. References <!-- ddd-anchor:6-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Deferring Operators and Triggers](https://airflow.apache.org/docs/apache-airflow/stable/authoring-and-scheduling/deferring.html)
- [Airflow Tasks](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/tasks.html)
- [Airflow Scheduler](https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/scheduler.html)

## 7. Implementation example: self-hosted CeleryExecutor, Triggerer, and PostgreSQL <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-celery-executortriggererpostgresql -->

On self-managed Linux, the scheduler runs CeleryExecutor in its own process, separate from the Celery worker and triggerer. The PostgreSQL metadata database stores deferred task instances and serialized triggers. For a normal resumption, the event payload is saved in the task instance’s continuation arguments. The diagram does not imply a separate, durable TriggerEvent log. Diagram 1 (Scheduler and Executor) covers the Redis and API server paths, which are omitted here.

| Function | Component |
| --- | --- |
| Initial execution and resumed execution | Celery Worker |
| Metadata database | PostgreSQL |
| Triggerer and asynchronous trigger execution | Airflow Triggerer |
| Scheduler、Executor | Airflow scheduler and CeleryExecutor |
| Wait target | External system in the operator's environment |

Trigger counts, triggerer counts, and runtime behavior have not been verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Deferring Operators and Triggers](https://airflow.apache.org/docs/apache-airflow/stable/authoring-and-scheduling/deferring.html)
- [Airflow Celery Executor](https://airflow.apache.org/docs/apache-airflow-providers-celery/stable/celery_executor.html)
- [Airflow Architecture Overview](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html)

- [Airflow 3.4.1 Deferrable Operators and Triggers](https://airflow.apache.org/docs/apache-airflow/3.4.1/authoring-and-scheduling/deferring.html)
- [Airflow 3.4.1 trigger event handling](https://github.com/apache/airflow/blob/3.4.1/airflow-core/src/airflow/models/trigger.py)
