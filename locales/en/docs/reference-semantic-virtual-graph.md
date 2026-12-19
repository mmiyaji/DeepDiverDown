# Mapping relational databases to a virtual knowledge graph <!-- ddd-anchor:rdb-%E3%81%8B%E3%82%89%E4%BB%AE%E6%83%B3%E3%83%8A%E3%83%AC%E3%83%83%E3%82%B8%E3%82%B0%E3%83%A9%E3%83%95%E3%81%B8%E3%81%AE%E5%AF%BE%E5%BF%9C%E4%BB%98%E3%81%91 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Access relational data such as a data warehouse as an RDF graph mapped to business concepts. Distinguish storing a copy of the resulting graph from exposing a virtual graph that queries the source database.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
A designer maps tables and columns to concepts and properties and defines how values such as primary keys generate IRIs. R2RML standardizes mappings from relational data to RDF datasets. The virtual graph uses those mappings and applicable vocabularies to translate SPARQL into queries against the relational data and returns RDF terms. A materialized design can instead store the generated output separately.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Virtual graphs generally leave data in the source. R2RML permits both virtual and materialized implementations; it does not require every implementation to translate SPARQL into SQL. Consider source permissions, SQL workload, NULL and type handling, IRI stability, and the semantics of data changes. A mapping alone does not establish metric calculations or access control.

## 4. Implementation example: Ontop and a relational database <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bontop-%E3%81%A8%E3%83%AA%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%8A%E3%83%AB-db -->
Ontop publishes a virtual graph from R2RML mappings and a lightweight ontology, translating SPARQL into SQL against the source relational database. The database represents a supported data source; hosting and access depend on the environment. Ontop has implementation-specific limits. Do not assume it supports all of SPARQL or OWL.

| Function | Component |
|---|---|
| Source data | Supported relational database |
| Mappings and concepts | R2RML mappings and RDFS or OWL 2 QL definitions |
| Virtual graph queries | Ontop SPARQL endpoint and SQL translation |
| Access | SPARQL client |

[W3C R2RML](https://www.w3.org/TR/r2rml/)、[Ontop Introduction](https://ontop-vkg.org/guide/)。

## 5. AWS implementation example: Ontop on ECS and RDS for PostgreSQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsontop-on-ecsrds-for-postgresql -->

Publish a container image with Ontop, the PostgreSQL JDBC driver, R2RML mappings, and OWL definitions to Amazon ECR. An Amazon ECS service maintains the desired number of AWS Fargate tasks. Ontop connects to a private RDS for PostgreSQL instance in the same VPC.

| Function | Component |
|---|---|
| Design and distribution | Amazon ECR image with designer-managed R2RML and OWL |
| SPARQL requests and SQL translation | Ontop on a Fargate task |
| Source tables and SQL execution | Amazon RDS for PostgreSQL |
| Query | SPARQL client and internal Application Load Balancer |

The internal load balancer forwards requests to Fargate tasks through an IP target group. Allow the task security group to reach the PostgreSQL port on RDS. Configure database credentials at startup rather than baking them into the image. This example uses a read-only database user for the target tables or views. Ontop rewrites supported data queries into SQL and returns the results in a SPARQL response.

- [Configure the Ontop container](https://ontop-vkg.org/tutorial/endpoint/endpoint-docker.html)
- [Connect Ontop to PostgreSQL](https://ontop-vkg.org/guide/databases/postgres)
- [Fargate task definitions for ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html)
- [Fargate task networking in ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html)
- [Connect to RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ConnectToPostgreSQLInstance.html)

This illustrative design combines documented features. Live connectivity, authentication, security settings, and disaster recovery have not been tested. The customer manages the application, configuration, data, and permissions, while AWS operates the underlying service infrastructure. The example does not assume access to provider-internal hosts.
