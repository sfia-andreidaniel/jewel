import {ReactNode, useState} from "react";
import {JewelConfigurator, ProductConfigurationChoices, ProductConfigurationEmitEventType} from "../src";
import {diamondProduct, ringProduct} from "./products";

// The assets are next to the page: at /assets on the dev server, under the path of the site
// (/jewel/assets) on GitHub Pages.
const assetsFolder = `${import.meta.env.BASE_URL}assets`;

function MyComponentWhereIEmbedTheConfigurator({children, small}: {children: ReactNode; small?: boolean}) {
    return <div className={`configurator-root${small ? " configurator-root--small" : ""}`}>{children}</div>;
}

/** A product page of the shop: the configurator, and what it reports back to the shop. */
function ProductPage({title, config, small}: {title: string; config: ProductConfigurationChoices<string>; small?: boolean}) {
    const [filters, setFilters] = useState<ProductConfigurationEmitEventType | null>(null);

    return (
        <section>
            <h2>{title}</h2>
            <MyComponentWhereIEmbedTheConfigurator small={small}>
                <JewelConfigurator assetsStaticFolderPrefix={assetsFolder} config={config} onConfigurationChange={setFilters} calculatePrice />
            </MyComponentWhereIEmbedTheConfigurator>
            <pre data-testid="configuration">{JSON.stringify(filters, null, 2)}</pre>
        </section>
    );
}

export function App() {
    return (
        <>
            <h1>Jewel configurator</h1>
            <p>
                Two product pages of a shop, each with its own configurator. The configurator only offers what
                the shop sells of the product, under the shop's names and prices, and adds up what the product
                costs the way it is configured (top-right corner); below each one is what it
                reports back to the shop (<code>onConfigurationChange</code>), to filter its catalogue with.
            </p>
            <p>
                The first one is 90% of the page width: resize the browser window and it follows. You can also
                drag the bottom-right corner of a box to resize it.
            </p>
            <div className="demo-grid">
                <ProductPage title="Product: a diamond (the jewelry is optional)" config={diamondProduct} />
                <ProductPage title="Product: a ring (a diamond that fits it is required)" config={ringProduct} small />
            </div>
        </>
    );
}
