require("LensStudio:InternetModule")

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {RoofScopeC1PlacementScenario} from "./RoofScopeC1PlacementScenario"
import {RoofScopeC2VoiceNoteScenario} from "./RoofScopeC2VoiceNoteScenario"
import {RoofScopeC3TagsScenario} from "./RoofScopeC3TagsScenario"
import {RoofScopeC4PlanesCountersScenario} from "./RoofScopeC4PlanesCountersScenario"
import {RoofScopeC5CaptureLongPinchScenario} from "./RoofScopeC5CaptureLongPinchScenario"
import {RoofScopeC6SummaryFinishScenario} from "./RoofScopeC6SummaryFinishScenario"
import {RoofScopeC7ResumeResetScenario} from "./RoofScopeC7ResumeResetScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {
      id: "roofscope-c1-marker-placement",
      typename: RoofScopeC1PlacementScenario.getTypeName()
    },
    {
      id: "roofscope-c2-voice-note",
      typename: RoofScopeC2VoiceNoteScenario.getTypeName()
    },
    {
      id: "roofscope-c3-tags",
      typename: RoofScopeC3TagsScenario.getTypeName()
    },
    {
      id: "roofscope-c4-planes-counters",
      typename: RoofScopeC4PlanesCountersScenario.getTypeName()
    },
    {
      id: "roofscope-c5-capture-long-pinch",
      typename: RoofScopeC5CaptureLongPinchScenario.getTypeName()
    },
    {
      id: "roofscope-c6-summary-finish",
      typename: RoofScopeC6SummaryFinishScenario.getTypeName()
    },
    {
      id: "roofscope-c7-resume-reset",
      typename: RoofScopeC7ResumeResetScenario.getTypeName()
    }
  ]
}
