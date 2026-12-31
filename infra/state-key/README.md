# Alchemy state passphrases

The relay and task cache keep their deployment state in Cloudflare. Alchemy's
[passphrase encryption](https://alchemy.run/state-store/) seals secret values on the
deploying machine. The Worker and client builds do not need the passphrase.
There is no separate key stack to deploy.

## First deployment

Generate a random 32-byte value in a password manager and keep it as 64 hex characters.
Save a recovery copy outside the checkout. Losing the passphrase loses access to the
sealed secrets. Anyone with the passphrase and a copy of the state can read them.

Set `ALCHEMY_STATE_PASSPHRASE` in the deploying stack's private `.env` file or its
process environment. Restrict the file to its owner. Use separate values for
`infra/relay` and `infra/task-cache`. For multiple relay stages, prepare a separate
file per environment and select it with `--env-file`. Keep these
values out of the repository-root env, client config and Worker bindings.

Reuse the same value for plans, deploys, reading private outputs and teardown of
that stage. Changing the environment variable alone cannot rotate a key. A previous
deployment sealed with another provider needs its original key and a state migration
before switching. Preserve that key and a backup of the state until recovery has been
verified.

## Relay CI

Set `ALCHEMY_STATE_PASSPHRASE` as a GitHub Actions **environment secret**. Use the
same value as the corresponding local deployment. Keep it out of repository secrets.

| GitHub environment                       | Passphrase                                                   |
| ---------------------------------------- | ------------------------------------------------------------ |
| `production`                             | Production relay only                                        |
| `relay-staging`                          | Staging relay only                                           |
| `relay-preview`, `relay-preview-cleanup` | The same preview value so cleanup can destroy preview stages |

The release workflow reads only the public `PublishClientConfig` record through
`--backend cloudflare`. It must never receive the production passphrase.
