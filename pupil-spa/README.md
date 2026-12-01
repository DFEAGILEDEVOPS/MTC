# PupilSpa

## Development server

Run `yarn start` for a dev server. Navigate to `http://localhost:4200/`. The app will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|module`.

## Build

Run `yarn build` to build the project. The build artifacts will be stored in the `dist/` directory. 

## Environment variables

The following environment variables can be injected at start up...

|Variable   |Type/Accepted Values   |Description   |
|---|---|---|
|`PUPIL_API_BASE_URL`   |`url`   |Pupil API base URL; defaults to `http://localhost:3003`. Also selects the admin hostname below.   |
|`ADMIN_BASE_URL`   |`url`   |Optional explicit admin URL. When unset, empty or the localhost default, use the mapping below.   |
|`API_URL`   |`url`   |in HPA mode this should target the pupil API.  In legacy mode it should be the base URL of the admin app   |
|`AUTH_URL`   |`url`   | The full URL for pupil authentication   |
|`AUTH_PING_URL`   |`url`   | The full URL for pinging pupil authentication |
|`CHECK_STARTED_URL`   |`url`   |Legacy mode only.  The full URL for check start notification   |
|`CHECK_SUBMISSION_URL`   |`url`   |Legacy mode only.  The full URL for check submission   |
|`PRODUCTION`   |`true / false`   |Production or debug mode   |
|`APPINSIGHTS_INSTRUMENTATIONKEY`   |`uuid`   |The instrumentation key of the Application insights instance   |
|`GA_CODE`   |`string`   |The unique identifier of the Google analytics instance   |
|`CHECK_START_ERROR_DELAY`   |`integer`   |The delay in milliseconds between attempts to submit the check started notification   |
|`CHECK_START_MAX_ATTEMPTS`   |`integer`   |The max number of attempts in submitting the check started notification   |
|`CHECK_SUBMISSION_ERROR_DELAY`   |`integer`   |The delay in milliseconds between attempts to submit the completed check   |
|`CHECK_SUBMISSION_MAX_ATTEMPTS`   |`integer`   |The max number of attempts in submitting the completed check   |
|`SUBMISSION_PENDING_MIN_DISPLAY`   |`integer`   |The minimum amount of time in milliseconds that the completed check submission pending view should display for   |
|`SUPPORT_NUMBER`   |`telephone number`   |The telephone number for helpdesk support   |
|`WEBSITE_OFFLINE`   |`true / false`   |Disables the pupil spa and shows a downtime message   |

## Admin hostname mapping

At container startup, [gen_config.sh](./gen_config.sh) uses the existing
`PUPIL_API_BASE_URL` to select the admin URL for the emergency availability check
and holding-page redirect. No additional Azure setting or database change is
needed for these mappings:

The [pupil release configuration](../deploy/release-config/pupil-spa.base.txt)
does not inject `ADMIN_BASE_URL` or depend on the `Env-AdminUrl` pipeline variable.
An `ADMIN_BASE_URL` setting already present in Azure may remain after deployment;
if retained, it is treated as an override as described below.

| Pupil API URL | Admin URL |
|---|---|
| `https://devauth-as-mtc.azurewebsites.net` | `https://devadmin-as-mtc.azurewebsites.net` |
| `https://testauth-as-mtc.azurewebsites.net` | `https://testadmin-as-mtc.azurewebsites.net` |
| `https://pp-auth.multiplication-tables-check.service.gov.uk` | `https://pp-admin.multiplication-tables-check.service.gov.uk` |
| `https://auth.multiplication-tables-check.service.gov.uk` | `https://admin.multiplication-tables-check.service.gov.uk` |
| `http://localhost:3003` | `http://localhost:3001` |

An explicit non-default `ADMIN_BASE_URL` takes precedence. API URLs with a trailing
slash are also recognised. Other, unmapped environments require an
explicit `ADMIN_BASE_URL` or a verified mapping added to the script. An unknown
API URL without an explicit admin URL causes configuration generation and container
startup to fail rather than silently using localhost or bypassing the switch.
Local generation still loads the repository-root `.env` file when present.

### If a hostname changes

1. Update the API/admin pair in [gen_config.sh](./gen_config.sh), the corresponding
   cases in [gen_config.test.cjs](./gen_config.test.cjs), and this table.
2. Run `yarn test:config`, then rebuild and redeploy the pupil app.
3. If the API hostname changes, update the existing `PUPIL_API_BASE_URL` deployment
   value too. If an explicit `ADMIN_BASE_URL` override is in use, update that value;
   it takes precedence over the mapping.
4. Update affected environment URLs in the [Playwright configuration](../test/pupil-hpa/playwright.config.ts)
   and [test pipeline](../azure-pipelines.yml). Verify the deployed
   `/assets/config.json` contains the expected `apiBaseUrl` and `adminBaseUrl`,
   then check sign-in and the emergency holding-page redirect.

Changing only a mapped admin hostname requires a code update and pupil app
redeployment, not new Azure settings or a database change.

## SAS Token

When generating a SAS token, you must ensure you set the following...
|Type   |Value    |
|---|---|
|`Allowed Services`   |`Queue`    |
|`Allowed Resource Types`|    `Object`    |
|`Allowed Permissions`|   `Add`   |

## Running unit tests

Run `yarn test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Connecting from Virtualised Clients

If you want to connect from a Virtualised client, perhaps for browser testing you may see this error:

```
Invalid Host header
```

This is a security precaution in the server.  You can temporarily allow them by starting 
the server like this: 

```shell
ng serve --disable-host-check
```

For Virtualbox users you can then access the site running on the Host's localhost by connecting to

```
http://10.0.2.2:<$port>/
```


## Frontend Notes

Styling uses [GOV.UK Frontend](https://frontend.design-system.service.gov.uk/), which is included in the package.json file as `govuk-frontend`.

`src/lib/shared-styles/_govuk-frontend.scss` imports the GOV.UK Frontend components the app uses. When you use a new component, import its styles there.

`node_modules` is a Sass include path in angular.json so that `govuk-frontend/dist/govuk/...` can be imported directly.



## Further help

To get additional help on the Angular CLI use `ng help` or go check out the [Angular CLI README](https://github.com/angular/angular-cli/blob/master/README.md).
