Feature: Inbound Shipment and Landed Cost

  As a business owner
  I want to allocate additional costs (duty, shipping) to my imported items
  So that I know the true "Landed Cost" of each item for accurate profit calculation

  Background:
    Given I am on the "Inbound Shipment" page
    And the following suppliers exist:
      | Name             |
      | Vikas Jewellers  |
      | Unique Creations |

  Scenario: Creating a new Shipment from Invoice
    When I select supplier "Vikas Jewellers"
    And I enter Invoice Number "INV-2026-001"
    And I enter Invoice Date "2026-02-12"
    And I select Currency "GBP"
    Then I should be able to proceed to "Add Items"

  Scenario: Adding Items and Allocating Costs
    Given I have started an invoice for "Vikas Jewellers"
    When I add the following items:
      | Code | Description | Qty | Weight (g) | Raw Cost  |
      | A01  | Gold Ring   | 1   | 10         | £100.00   |
      | A02  | Heavy Chain | 1   | 50         | £500.00   |
    And I add an expense "Shipping" of £30.00 allocated by "Value"
    Then the "Landed Unit Cost" for "A01" should be £105.00
      # Calculation: 100 + (30 * 100/600) = 100 + 5 = 105
    And the "Landed Unit Cost" for "A02" should be £525.00
      # Calculation: 500 + (30 * 500/600) = 500 + 25 = 525
    And the Grand Total should be £630.00

  Scenario: Committing to Inventory
    Given I have allocated costs and reviewed the specific totals
    When I click "Commit to Inventory"
    Then 2 new items should be added to the Inventory
    And the items should have "Source" set as "Invoice"
    And the items' "GBP Base Price" should match the "Landed Unit Cost"
