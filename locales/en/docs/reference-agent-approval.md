# AI Agent Approval, Resumption, and Observability <!-- ddd-anchor:ai-%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E3%81%AE%E6%89%BF%E8%AA%8D%E5%86%8D%E9%96%8B%E3%81%A8%E8%A6%B3%E6%B8%AC -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An agent proposes a change to a business system, and a person reviews the target and operation before execution. Separate responsibility for state persistence, resumption, external actions, and observability.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The agent presents the target and arguments for the change and saves the pending approval state. Once it receives the approver's decision, it checks the executing principal's permissions and the target before calling the update tool. Review the action and result in a trace. A rejection does not trigger an external update.

## 3. Retries and Observability <!-- ddd-anchor:3-%E5%86%8D%E8%A9%A6%E8%A1%8C%E3%81%A8%E8%A6%B3%E6%B8%AC -->

If the approved target changes, confirm it again. Use an idempotency key and record the result for each operation so that resuming or retrying does not repeat external actions. Decide which arguments and results to record, how to handle sensitive information, and how long to retain records.

## 4. Implementation Example: LangGraph and OpenTelemetry <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Blanggraph-%E3%81%A8-opentelemetry -->

A LangGraph interrupt pauses execution and persists state through a checkpointer. Resume using the same thread ID and a resume value. As the interrupted node starts again from the beginning, account for re-execution of operations with side effects.

| Function | Example Components |
|---|---|
| Request and Execution | User Interface and LangGraph Graph |
| Approval | Approval Interface and Approver |
| State Persistence | Checkpointer and Durable Store |
| External Update | Authorized update tools, business systems, idempotency keys |
| Observability and Evaluation | OpenTelemetry Tracing Infrastructure and Evaluator |

You manage the hosts running LangGraph and the update tool, durable checkpoints, the approval interface, authentication, permissions to update external systems, and the observability destination. Products and providers for the durable store, business system, and tracing service are not selected. This representative example combines documentation and has not been tested. Implement authentication, the approval interface, and the update destination for the chosen environment. References: [LangGraph interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts), [durable execution](https://docs.langchain.com/oss/python/langgraph/durable-execution), and [OpenTelemetry](https://opentelemetry.io/blog/2026/genai-observability/).


## 5. Implementation Example: Step Functions, Lambda, and Amazon Bedrock <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bstep-functionslambdaamazon-bedrock -->

A Step Functions Standard workflow stores a proposed change and waits for a person's approval. Only approved cases are updated, by a dedicated Lambda function.

| Function | Component |
| --- | --- |
| Proposal and Pending Approval | AWS-managed Step Functions Standard and Lambda. Bedrock generates the proposal. |
| Approver Identity and Decision | Cognito and API Gateway validate JWTs and required route scopes. The approval API's Lambda function checks case-level permissions and matches the proposal version. |
| Persistence and Updates | DynamoDB stores approval state. Only the update Lambda in the approved path can write to the case table. |
| Observability | Record correlation IDs, decisions, and results in CloudWatch. |

AWS operates the infrastructure for each service. The customer configures and manages the workflows, Lambda code, Bedrock model selection, permissions, tables, logs, and approval screens. Do not assume anything about Lambda execution hosts or Bedrock internals beyond their documented interfaces. This representative architecture combines several official sources and has not been tested as a whole. Verify permissions, expiration, retries, and recovery during implementation.

Keep task tokens server-side. Show approvers a proposal only when they have access to the case. Rejecting or expiring a request does not reach the update path. Use one DynamoDB transaction for the case update conditional on its version and for creating an operation record conditional on the operation ID not already existing. On retry, verify that an existing operation record matches the requested change, then return its result. This does not guarantee deduplication after record retention or for effects in other systems. Limit IAM access to execution history, and configure logging to omit request text, credentials, and task tokens.

Official documentation

- [Step Functions: Wait for a Task Token](https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html)
- [API Gateway JWT Authorizer](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html)
- [Amazon Bedrock Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html)
- [DynamoDB Transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
- [Step Functions and CloudWatch Logs](https://docs.aws.amazon.com/step-functions/latest/dg/cw-logs.html)
