import {ReactNode, useState} from "react";
import {DiamondShapes, JewelConfiguration, JewelConfigurator, JewelryType} from "../src";

function MyComponentWhereIEmbedTheConfigurator({children, small}: {children: ReactNode; small?: boolean}) {
    return <div className={`configurator-root${small ? " configurator-root--small" : ""}`}>{children}</div>;
}

export function App() {
    const [configuration, setConfiguration] = useState<JewelConfiguration | null>(null);

    return (
        <>
            <h1>Jewel configurator</h1>
            <p>
                Two independent configurators on one page. The first one is 90% of the page width: resize the
                browser window and it follows. You can also drag the bottom-right corner of a box to resize it.
                The second one only offers a few shapes and rings.
            </p>
            <div className="demo-grid">
                <div>
                    <MyComponentWhereIEmbedTheConfigurator>
                        <JewelConfigurator assetsStaticFolderPrefix="/assets" onConfigurationChange={setConfiguration} />
                    </MyComponentWhereIEmbedTheConfigurator>
                    <pre data-testid="configuration">{JSON.stringify(configuration, null, 2)}</pre>
                </div>
                <MyComponentWhereIEmbedTheConfigurator small>
                    <JewelConfigurator
                        assetsStaticFolderPrefix="/assets"
                        diamondShapes={[DiamondShapes.SHAPE_PRINCESS, DiamondShapes.SHAPE_OVAL, DiamondShapes.SHAPE_HEART]}
                        jewelryTypes={[JewelryType.RING]}
                    />
                </MyComponentWhereIEmbedTheConfigurator>
            </div>
        </>
    );
}
