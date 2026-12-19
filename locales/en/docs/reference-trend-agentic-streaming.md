# Event-driven data management agents <!-- ddd-anchor:%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E9%A7%86%E5%8B%95%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E7%AE%A1%E7%90%86%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88 -->

## 1. Scope and trend <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%8B%95%E5%90%91 -->
An agent evaluates an ongoing stream of data events and takes necessary action after human approval. Gartner's public 2026 announcement names agentic data streaming and agentic data management as trends. This reference uses that announcement, not the full paid report.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
A data source publishes events, and a consumer reads them from a durable event log. The application sends each event to an agent for evaluation. If a change is needed, it records a proposal, obtains operator approval, and performs the action with an authorized tool. Keep the processing position, execution state, and action results for resumption and auditing.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Receiving an event does not guarantee correct autonomous decisions or exactly-once external actions. Account for duplicates, ordering, delays, retries and resumption, tool permissions, sensitive data, and incorrect decisions. Make writes idempotent. Consider how offset commits align with external updates, and provide approval, a stop mechanism, and monitoring.

## 4. Deployment example: Kafka and LangGraph <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bkafka-%E3%81%A8-langgraph -->
A Kafka producer publishes events to a topic, and the application's Kafka consumer reads them. The application invokes LangGraph and uses its checkpointer and interrupt to pause for approval and resume. Approved actions use application-provided tools. The operator implements Kafka–LangGraph integration, offset commits, the approval UI, idempotence, and access control; these are not assumed to be built-in product integration.

| Function | Component |
|---|---|
| Event delivery | Kafka topic and application consumer |
| Evaluation and state | LangGraph and checkpointer |
| Approval and action | Human approver and application-provided tools |
| Operations | Consumer offsets and execution/action logs |

[Gartner 2026 announcement](https://www.gartner.com/en/newsroom/press-releases/2026-06-16-gartner-identifies-the-top-trends-for-data-and-analytics), [Kafka Consumer](https://kafka.apache.org/documentation/#consumerapi), [LangGraph interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts), and [LangGraph durable execution](https://docs.langchain.com/oss/python/langgraph/durable-execution).


## 5. Deployment example: Amazon MSK with LangGraph on ECS and RDS <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-msk-%E3%81%A8-ecs-%E4%B8%8A%E3%81%AE-langgraphrds -->

ECS on Fargate receives data-quality events from Amazon MSK. LangGraph drafts a case for review and records it in a registry after a human approves it.

| Function | Component |
| --- | --- |
| Event log and intake | Amazon MSK Kafka topic and Fargate consumer. |
| Evaluation and pending approval | The LangGraph application on ECS invokes Bedrock and uses PostgresSaver on RDS to store thread state. |
| Approval and action | API Gateway verifies the Cognito token and forwards the approval request to the ECS application through a VPC Link and internal ALB. The application checks permission and the proposal version; a dedicated Lambda records the approved case. Lambda is configured to access RDS through the VPC. |
| Action history | An action registry in RDS and correlation IDs in CloudWatch Logs. |

Disable Kafka auto-commit. For each partition, commit the next offset after the longest prefix of consumed records durably stored in the intake database. Do not commit past an unstored record. A failure after saving an event to the intake database but before committing its offset can cause redelivery; handle duplicates with a uniqueness constraint on the event ID. Claim pending work and manage resumption per thread to prevent workers from interfering. Do not register unapproved proposals. On resume with the same thread, LangGraph reruns the interrupted node from the beginning. Put external actions in a separate node after approval and use operation IDs to prevent duplicate registration if that node is retried. Save the case and operation ID in one database transaction. Do not assume exactly-once delivery from Kafka through the external action. Configure authentication and private networking for MSK and RDS, reachability for the approval API, and what is written to logs.

Official documentation

- [Connecting to Amazon MSK](https://docs.aws.amazon.com/msk/latest/developerguide/client-access.html)
- [Committing Kafka consumer offsets](https://kafka.apache.org/42/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html)
- [LangGraph interrupts and resumption](https://docs.langchain.com/oss/python/langgraph/interrupts)
- [LangGraph persistence](https://docs.langchain.com/oss/python/langgraph/persistence)
- [Amazon Bedrock Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html)
- [API Gateway JWT Authorizer](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)
- [API Gateway HTTP API private integrations](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-develop-integrations-private.html)

In the generic example, the operator runs the consumer and LangGraph on their own host. Hosting and ownership for Kafka, checkpoint storage, managed tools, and the model provider are not specified; the operator designs connectivity and persistence. In the AWS example, AWS operates the underlying services, while the customer manages task and Lambda code, model, API, authentication and network settings, data, and permissions. Lambda connects to the customer VPC to access RDS; the customer does not control the service's underlying runtime. API Gateway uses Cognito's public key to verify JWTs. If the route requires authorization scopes, the token must contain at least one of them. This example combines product documentation; versions, authentication, networking, and retry behavior were not tested end to end.
