# Featurebook > SW_ServiceWorkerTad.md
Go to [Featurebook > Index](../FEATUREBOOK.md)

## TOC

* [`@Scenario` `feature_BOOT()`](#feature_BOOT)
* [`@Scenario` `feature_TR_transpile_TS_and_TSX()`](#feature_TR_transpile_TS_and_TSX)

## Scenarios

<a id="feature_BOOT"></a>
<table>
<tr><td> 

`@Scenario` `feature_BOOT()`<br />
</td></tr>
<tr><td>

At boot, verifies if SW is installed. If not: install, reload page and continue.
</td></tr>
</table>

<a id="feature_TR_transpile_TS_and_TSX"></a>
<table>
<tr><td> 

`@Scenario` `feature_TR_transpile_TS_and_TSX()`<br />
</td></tr>
<tr><td>

Fetch of files of type `*.ts` and `*.tsx` is intercepted. The original TS(X) content is transpiled. 
Hence the browser can run the corresponding code.
</td></tr>
</table>
