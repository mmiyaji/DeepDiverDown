# Graphiti's temporal knowledge graph <!-- ddd-anchor:graphiti-%E3%81%AE%E6%99%82%E9%96%93%E3%82%92%E6%89%B1%E3%81%86%E7%9F%A5%E8%AD%98%E3%82%B0%E3%83%A9%E3%83%95 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Extract entities and relationships from episodes, and update and search a graph with temporal information.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Graphiti ingests episodes, extracts and matches entities and relationships, and updates the graph. It distinguishes when a fact is valid from when the system learned or recorded it. Search can use semantic and keyword matching.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Extraction and time interpretation depend on the model and input. Closing a fact's validity interval while keeping its history is not the same as deleting stored data. Define provenance, authentication, and requirements for updates and deletion.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

This official quickstart example uses the Graphiti Python client with Neo4j to ingest and query episodes. Configure the providers for the LLM and embeddings separately.

| Function | Component |
|---|---|
| Client application | Python client application |
| Episode ingestion | Graphiti episode ingestion |
| Graph with temporal information | Neo4j graph |
| Graph search | Graphiti search |
| Use of search results | Analytics and agents |
| Extraction and embedding models | Configured LLM and embedding model |

In this example, the customer runs the Python application and Neo4j on separate hosts and manages database data, backups, authentication, and model connections. The model provider is unspecified and no cloud boundary is assumed. Verify versions and persistence during adoption; the illustrative combination has not been tested.

[Graphiti quickstart](https://github.com/getzep/graphiti/blob/main/examples/quickstart/README.md)、[Graphiti](https://github.com/getzep/graphiti)。

## 5. AWS implementation example: EC2, Neo4j, and EBS <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ec2neo4jebs -->

Run the Python application with Graphiti and a Neo4j Community Edition container on the same Linux Amazon EC2 instance. As in Graphiti's Neo4j quickstart, use the external OpenAI API for extraction and embeddings.

| Functional role | Implementing component |
|---|---|
| Application, ingestion, and search | Python application and in-process Graphiti on EC2 |
| Graph with temporal information | Neo4j Community Edition accessed over Bolt |
| Graph persistence | Amazon EBS data volume assigned to Neo4j's `/data` |
| Extraction and embeddings | OpenAI API outside the AWS account |
| Use of search results | Analytics or agents that consume relevant facts |

AWS provides the EC2 and EBS infrastructure. The customer manages the OS, Graphiti, Neo4j, data, and access. The OpenAI API sits outside the AWS account; the customer manages API credentials and transmitted data. This untested example combines vendor references. Verify model and database versions, connectivity, and recovery during adoption.

Graphiti is licensed under Apache-2.0, and Neo4j Community Edition under GPLv3. Choose Neo4j 5.26 or later as supported by Graphiti. AWS provides virtual machines and block storage; the operator manages updates, monitoring, database backups, and recovery.

- [Graphiti Neo4j quickstart](https://github.com/getzep/graphiti/blob/main/examples/quickstart/README.md)
- [Graphiti license and requirements](https://github.com/getzep/graphiti/blob/main/pyproject.toml)
- [Neo4j Docker volumes](https://neo4j.com/docs/operations-manual/current/docker/mounting-volumes/)
- [Neo4j licensing](https://neo4j.com/open-source-project/)
- [Amazon EBS persistent block storage](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/storage_ebs.html)
