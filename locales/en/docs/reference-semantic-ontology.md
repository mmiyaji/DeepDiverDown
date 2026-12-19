# Ontologies and RDF knowledge graphs <!-- ddd-anchor:%E3%82%AA%E3%83%B3%E3%83%88%E3%83%AD%E3%82%B8%E3%83%BC%E3%81%A8-rdf-%E3%83%8A%E3%83%AC%E3%83%83%E3%82%B8%E3%82%B0%E3%83%A9%E3%83%95 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Represent business terms, relationships, and data as an identifiable graph for queries and inference. This serves a different purpose from a semantic layer focused on metric definitions and SQL generation, but the two can share business terminology.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Business stakeholders and stewards define concepts such as Customer and Order, their names, and relationships. RDF 1.1 models a graph as a set of subject–predicate–object triples. IRIs identify named resources, but RDF also permits unnamed blank nodes and literals that represent values. RDFS defines constructs such as class and property hierarchies; OWL is a more expressive ontology language. SKOS models thesauri and taxonomies, including concepts, preferred and alternative labels, hierarchies, and mappings. Store the RDF data and definitions, configure inference where needed, and query graph patterns with SPARQL.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Under OWL's open-world semantics, a fact that has not been stated is not necessarily false. Inferences depend on the reasoner and its configuration; not every OWL inference is enabled automatically. An SKOS concept hierarchy is not an OWL class hierarchy. Track IRI naming, versions, provenance, access, and inferred results separately. Explicit data validation with SHACL is a separate process.

## 4. Implementation example: Apache Jena and Fuseki <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bapache-jena-%E3%81%A8-fuseki -->
Load RDF data and RDFS vocabulary in Turtle into Jena Fuseki, explicitly enable RDFS inference, and query with SPARQL. Unlike the general diagram, which also explains OWL and SKOS, this example is limited to Jena's RDFS configuration. Design hosting and access control separately.

| Function | Component |
|---|---|
| Business definitions | RDFS vocabulary file and steward |
| Entities and relationships | RDF data in Turtle |
| Storage and inference | Fuseki dataset and RDFS inference configuration |
| Query | Fuseki SPARQL endpoint and client |

[W3C RDF 1.1](https://www.w3.org/TR/rdf-concepts/)、[OWL 2 Primer](https://www.w3.org/TR/owl2-primer/)、[SKOS](https://www.w3.org/TR/skos-reference/)、[Apache Jena RDFS](https://jena.apache.org/documentation/rdfs/)、[SPARQL](https://www.w3.org/TR/sparql11-query/)。

## 5. AWS implementation example: Fuseki on EC2 with Amazon EBS <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsfuseki-on-ec2amazon-ebs -->

Install Apache Jena Fuseki on one Linux Amazon EC2 instance. Mount an Amazon EBS volume in the same Availability Zone as a filesystem and use it as Jena TDB2's storage path.

| Function | Component |
|---|---|
| Prepare vocabulary and entity data | RDFS vocabulary and data in Turtle on Amazon S3 |
| RDF storage | Jena TDB2 base graph on EBS |
| Inference and queries | Fuseki on EC2. Configure the base graph and RDFS Rule Reasoner in the assembler's `ja:InfModel` |
| Access | Authorized SPARQL clients |

An operator retrieves the Turtle files from S3 and loads the vocabulary and data into the base graph used for inference. Fuseki exposes the graph's inference view to queries. EBS persists TDB2 files; the operator maintains Fuseki and Jena.

- [Configure inference in Fuseki](https://jena.apache.org/documentation/fuseki2/fuseki-configuration)
- [Apache Jena TDB2](https://jena.apache.org/documentation/tdb2/index.html)
- [Attaching an Amazon EBS volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

This illustrative design combines documented features. Live connectivity, authentication, security settings, and disaster recovery have not been tested. The customer manages the application, configuration, data, and permissions, while AWS operates the underlying service infrastructure. The example does not assume access to provider-internal hosts.
