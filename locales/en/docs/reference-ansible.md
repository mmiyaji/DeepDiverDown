# Ansible configuration management and remote execution <!-- ddd-anchor:ansible-%E3%81%AE%E6%A7%8B%E6%88%90%E7%AE%A1%E7%90%86%E3%81%A8%E3%83%AA%E3%83%A2%E3%83%BC%E3%83%88%E5%AE%9F%E8%A1%8C -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

In this example, the control node connects to managed Linux hosts over SSH and uses Python-based modules to apply packages and configuration. No resident agent is needed on the hosts. Idempotence depends on the module and task; check mode support also varies by module.

## 2. How it works <!-- ddd-anchor:2-%E4%BB%95%E7%B5%84%E3%81%BF%E3%81%A8%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

- **Define tasks and targets**: Playbooks describe tasks; the inventory lists the targets.
- **Execution control**: With the default linear strategy, each task finishes across the current batch of hosts before the next task starts.
- **Connection and modules**: Usually connects over SSH and runs modules on the target.
- **Managed host**: Requires authentication, the necessary privileges, and a suitable Python environment.
- **Configured service**: Tasks change packages and configuration.

- Task and target definitions → execution control: Read targets and tasks.
- Execution control → connection and modules: Run modules over SSH.
- Connection and modules → managed host: Execute on the host.
- Managed host → configured service: Apply packages and configuration.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E8%80%83%E6%85%AE -->

In this example, the control node connects to managed Linux hosts over SSH and uses Python-based modules to apply packages and configuration. No resident agent is needed on the hosts. Idempotence depends on the module and task; check mode support also varies by module.

## 4. Example deployment: Linux control node and managed Linux hosts <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-%E5%88%B6%E5%BE%A1%E3%83%8E%E3%83%BC%E3%83%89%E3%81%A8-linux-%E7%AE%A1%E7%90%86%E5%AF%BE%E8%B1%A1 -->

In this example, the control node connects to managed Linux hosts over SSH and uses Python-based modules to apply packages and configuration. No resident agent is needed on the hosts. Idempotence depends on the module and task; check mode support also varies by module.

This illustrative configuration combines official documentation; it does not represent a specific deployment or a tested setup.

| Function | Component | Description |
| --- | --- | --- |
| Task and target definitions | Playbook and inventory | Playbooks describe tasks; the inventory lists the targets. |
| Execution control | ansible-playbook on Linux | With the default linear strategy, each task finishes across the current batch of hosts before the next task starts. |
| Connection and modules | SSH and Python modules on the target | Usually connects over SSH and runs modules on the target. |
| Managed host | Managed Linux host | Requires authentication, the necessary privileges, and a suitable Python environment. |
| Configured service | nginx and configuration on the target | Tasks change packages and configuration. |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Ansible architecture](https://docs.ansible.com/projects/ansible/latest/dev_guide/overview_architecture.html)
- [Installing Ansible](https://docs.ansible.com/projects/ansible/latest/installation_guide/intro_installation.html)
- [Playbooks](https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_intro.html)
