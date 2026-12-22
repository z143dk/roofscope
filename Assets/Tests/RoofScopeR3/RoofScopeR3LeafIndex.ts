/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * LEAF Scenario Index registering all Round 3 verification scenarios.
 */

import {
  type ScenarioIndexEntry,
  scenariosIndex,
} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import { MeasureAndCloseFacetScenario } from "./MeasureAndCloseFacetScenario"
import { EstimateMaterialAndWasteScenario } from "./EstimateMaterialAndWasteScenario"
import { MultiFacetAndResetScenario } from "./MultiFacetAndResetScenario"

@component
export class RoofScopeR3LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioIndexEntry[] = [
    {
      id: "roofscope-r3-measure-close-facet",
      typename: MeasureAndCloseFacetScenario.getTypeName(),
    },
    {
      id: "roofscope-r3-estimate-material-waste",
      typename: EstimateMaterialAndWasteScenario.getTypeName(),
    },
    {
      id: "roofscope-r3-multifacet-reset",
      typename: MultiFacetAndResetScenario.getTypeName(),
    },
  ]
}
