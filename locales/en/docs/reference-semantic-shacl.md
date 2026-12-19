# Validate RDF data with SHACL <!-- ddd-anchor:shacl-%E3%81%AB%E3%82%88%E3%82%8B-rdf-%E3%83%87%E3%83%BC%E3%82%BF%E6%A4%9C%E8%A8%BC -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Define shapes and business constraints, evaluate them against RDF data, and correct any violations and revalidate the data.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
A designer uses a SHACL shapes graph to specify target nodes and property constraints. For example, an order may be required to have at least one customer. A validator takes the shapes graph and data graph as input and produces a validation report containing the conformance status and violations. A steward reviews the report, adjusts the data or constraints, and runs validation again.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
SHACL validates data against supplied shapes. This serves a different purpose from OWL inference and its treatment of unstated facts under open-world semantics. When data refers to external resources, specify the validation graph's scope. If inference is needed, decide whether to supply previously inferred facts or use an entailment regime the validator supports. Conformance does not prove the input is complete or correct for the business. Consider access to both data and reports before publishing them.

## 4. Implementation example: Apache Jena SHACL <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bapache-jena-shacl -->
Pass the SHACL shapes and RDF data in Turtle to Apache Jena's `shacl validate`. This is a command-line example. Fuseki also supports a dedicated operation when configured, but this diagram does not assume automatic server startup or public exposure.

| Function | Component |
|---|---|
| Constraint definition | Turtle file containing SHACL shapes |
| Validation input | RDF Turtle file |
| Validation and reporting | Jena SHACL command and validation report |
| Supported | Data steward |

[W3C SHACL](https://www.w3.org/TR/shacl/)、[Apache Jena SHACL](https://jena.apache.org/documentation/shacl/)。

## 5. AWS implementation example: Batch SHACL validation with CodeBuild <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bawscodebuild-%E3%81%A7-shacl-%E3%83%90%E3%83%83%E3%83%81%E6%A4%9C%E8%A8%BC -->

Start the AWS CodeBuild validation project. Its build environment uses `buildspec.yml` to fetch the specified data and shapes from S3 and runs `shacl validate --shapes SHAPES.ttl --data DATA.ttl` from a pinned Jena release.

| Function | Component |
|---|---|
| Input data and constraints | Turtle files on Amazon S3 |
| Validation | Apache Jena SHACL CLI in the CodeBuild environment |
| Report storage | Build artifacts on Amazon S3 |
| Review and correction | Data steward |

Grant the CodeBuild service role read access to input objects and write access to artifacts. Inspect the report's `sh:conforms` and violation entries. If validation gates distribution, save the report first and distinguish a failed job from nonconforming data.

- [Apache Jena SHACL CLI](https://jena.apache.org/documentation/shacl/)
- [AWS CodeBuild buildspec](https://docs.aws.amazon.com/codebuild/latest/userguide/build-spec-ref.html)
- [AWS CodeBuild project](https://docs.aws.amazon.com/codebuild/latest/userguide/create-project.html)

This example combines documented capabilities. Configuration, authentication, connectivity, and recovery have not been tested in a live environment. The provider runs the infrastructure; the customer manages the data, permissions, and job configuration. Direct access to provider-internal hosts is not assumed.
